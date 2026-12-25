'use strict';
// Reads the numbers of a beginner lesson back from what the reader sees: every sum in the text, and every circuit
// drawing, solved from its own labels and wires.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {pinsOf}=require('./check-diagram-nets');

// Units as powers of volt, ampere and second, their size in those, and the powers of a temperature and a length if there are any.
const UNITS={'V':[1,0,0,1],'mV':[1,0,0,1e-3],'µV':[1,0,0,1e-6],'µW':[1,1,0,1e-6],'ns':[0,0,1,1e-9],'A':[0,1,0,1],'mA':[0,1,0,1e-3],'µA':[0,1,0,1e-6],'nA':[0,1,0,1e-9],'%':[0,0,0,1e-2],'mΩ':[1,-1,0,1e-3],'Ω':[1,-1,0,1],'kΩ':[1,-1,0,1e3],'MΩ':[1,-1,0,1e6],
    'W':[1,1,0,1],'mW':[1,1,0,1e-3],'J':[1,1,1,1],'C':[0,1,1,1],'s':[0,0,1,1],'ms':[0,0,1,1e-3],'µs':[0,0,1,1e-6],'C per second':[0,1,0,1],
    'Hz':[0,0,-1,1],'kHz':[0,0,-1,1e3],'MHz':[0,0,-1,1e6],'µF':[-1,1,1,1e-6],'nF':[-1,1,1,1e-9],'pF':[-1,1,1,1e-12],'V/µs':[1,0,-1,1e6],'µH':[1,-1,1,1e-6],'mJ':[1,1,1,1e-3],'°C':[0,0,0,1,1],'°C/W':[-1,-1,0,1,1],'mm':[0,0,0,1e-3,0,1],'dB':[0,0,0,1]};
const powers=u=>[...u.slice(0,3),u[4]||0,u[5]||0];
const TOKEN=/^(?:(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\^(\d+(?:\.\d+)?))?(?: (C per second|V\/µs|°C\/W|°C|MΩ|kΩ|mΩ|Ω|mA|µA|nA|A|mV|µV|V|mW|µW|W|mJ|J|C|ms|µs|ns|s|MHz|kHz|Hz|µF|nF|pF|µH|mm|dB)(?![A-Za-zΩ/²])|(%))?|([×÷∥+−=()π]|ln(?= ?[\d(])))/;

// Works out one side of a sum. Returns the value, its unit, and how far a printed number may be off by rounding.
function side(tokens,where){
    let i=0;
    const same=(a,b)=>assert.equal(a.unit.join(),b.unit.join(),'the units do not fit in: '+where);
    const atom=()=>{
        const t=tokens[i++];
        assert(t,'a sum breaks off in: '+where);
        if(t.op==='('){const inner=sum();assert(tokens[i]&&tokens[i++].op===')','a bracket stays open in: '+where);return inner;}
        if(t.op==='−'){const x=atom();return {...x,v:-x.v};}
        if(t.op==='ln'){const x=atom();assert(!x.unit.some(Boolean)&&x.v>0,'ln needs a plain number above zero in: '+where);return {v:Math.log(x.v),unit:[0,0,0,0,0],off:0};}
        if(t.op==='π')return {v:Math.PI,unit:[0,0,0,0,0],off:0};
        assert(!t.op,'two signs in a row in: '+where);
        const u=t.unit?UNITS[t.unit]:[0,0,0,1],plain=t.text.replace(/,/g,''),digits=(plain.split('.')[1]||'').length;
        if(t.power){assert(!t.unit,'a power of a unit in: '+where);return {v:(+plain)**t.power,unit:[0,0,0,0,0],off:0};}
        // As the first number of a comparison, only one with three digits or more can itself be a rounded result.
        return {v:+plain*u[3],unit:powers(u),off:0.5*10**-digits*u[3],rounded:plain.replace('.','').replace(/^0+/,'').length>2};
    };
    const product=()=>{
        let a=atom();
        while(tokens[i]&&'×÷∥'.includes(tokens[i].op||'?')){
            const op=tokens[i++].op,b=atom();
            if(op==='∥'){same(a,b);a={v:a.v*b.v/(a.v+b.v),unit:a.unit,off:0};}
            else a={v:op==='×'?a.v*b.v:a.v/b.v,unit:a.unit.map((p,k)=>op==='×'?p+b.unit[k]:p-b.unit[k]),off:0};
        }
        return a;
    };
    const sum=()=>{
        let a=product();
        while(tokens[i]&&'+−'.includes(tokens[i].op||'?')){
            const plus=tokens[i++].op==='+',b=product();
            same(a,b);a={v:plus?a.v+b.v:a.v-b.v,unit:a.unit,off:0};
        }
        return a;
    };
    const out=sum();
    assert.equal(i,tokens.length,'cannot read: '+where);
    return out;
}

// Every "a × b = c" in a text. Each printed result has to be the rounded value of what stands before it.
exports.sums=text=>{
    const found=[];
    let run=[],start=0;
    const close=end=>{
        const where=text.slice(start,end).trim(),sides=[[]];
        for(const t of run)if(t.op==='=')sides.push([]);else sides[sides.length-1].push(t);
        run=[];
        // A side with a letter in it, such as I × 2 kΩ, leaves a sign without a number. It is a formula and not a sum.
        const half=t=>t&&'×÷∥+−'.includes(t.op||'?');
        const full=sides.filter(s=>s.length&&!half(s[s.length-1])&&!(half(s[0])&&s[0].op!=='−'));
        if(full.length<2)return;
        const values=full.map(s=>side(s,where));
        for(let k=1;k<values.length;k++){
            const [a,b]=[values[k-1],values[k]];
            assert.equal(a.unit.join(),b.unit.join(),'the units do not fit in: '+where);
            assert(Math.abs(a.v-b.v)<=(a.rounded?a.off:0)+b.off+1e-9*Math.abs(a.v),'wrong sum: '+where);
        }
        found.push(where);
    };
    for(let at=0;at<text.length;){
        const m=/[A-Za-z\d.,^]/.test(text[at-1]||' ')&&!run.length?null:text.slice(at,at+40).match(TOKEN);
        // 2π is 2 × π.
        if(m){if(!run.length)start=at;if(m[5]==='π'&&run.length&&run[run.length-1].text)run.push({op:'×'});run.push(m[5]?{op:m[5]}:{text:m[1],power:m[2],unit:m[3]||m[4]});at+=m[0].length;}
        else if(/\s/.test(text[at]))at++;
        else{close(at);at++;}
    }
    close(text.length);
    return found;
};

// The checker checks itself: right sums pass, wrong ones and wrong units do not.
for(const good of ['ln(153 mV ÷ 101 µV) = 7.32.','so 22 Ω × 710 pF = 15.6 ns, and','2 × ln(8) = 4.16','After 18 × ln 2 = 12.48 time constants'])exports.sums(good);
for(const bad of ['ln(153 mV ÷ 101 µV) = 7.42.','22 Ω × 710 pF = 15.6 µs','ln(153 mV) = 5.03','18 × ln 2 = 12.58','38.1 µV × 2 = 76.2 mV'])assert.throws(()=>exports.sums(bad),'the sum checker accepts: '+bad);

// The text of a page, with a bar where a paragraph, a cell or a choice ends, and a hat before a raised number.
exports.words=html=>html.replace(/<script>[\s\S]*?<\/script>/g,'').replace(/&nbsp;/g,' ').replace(/<sup>/g,'^').replace(/<\/?(?:sub|strong|em|a|span)\b[^>]*>/g,'').replace(/<[^>]+>/g,'|').replace(/\s+/g,' ');

// The different values with a unit in a lesson, its scripts included, each once and in order of size within a unit.
exports.values=html=>{
    const text=html.replace(/&nbsp;|\\u00a0/g,' ').replace(/ kilohms?\b/g,' kΩ'),order=Object.keys(UNITS),seen=new Map();
    for(const m of text.matchAll(/(?<![\w.,−-])(\d[\d,]*(?:\.\d+)?) (MΩ|kΩ|Ω|mA|A|mV|V|mW|W|J|C|s)(?![A-Za-zΩ])/g))seen.set(m[1]+' '+m[2],[order.indexOf(m[2]),+m[1].replace(/,/g,'')]);
    return [...seen].sort(([,a],[,b])=>a[0]-b[0]||a[1]-b[1]).map(([name])=>name);
};

// The drawings of a lesson, as its own script passes them to the renderer.
exports.drawings=html=>{
    const {context}=createLessonContext(html),list=[],draw=context.ComponentModels.diagram;
    context.ComponentModels.diagram=function(spec){list.push(spec);return draw.apply(this,arguments);};
    for(const script of extractScripts(html))vm.runInContext(script,context);
    return list;
};

const DIRECTIONS={E:[1,0],W:[-1,0],S:[0,1],N:[0,-1]};
const ohms=s=>{const m=String(s).match(/^([\d.]+) (MΩ|kΩ|Ω)$/);return m?+m[1]*UNITS[m[2]][3]:null;};

// Solves a drawing for steady voltages and currents. `other` gives the resistance of a part without one, by its key,
// and the voltage of a source without one. `other.ports` gives the voltage of each port by its label, or null for a
// port that nothing drives. `other.opamp` describes every op-amp: `offset` is how far feedback holds the − input above
// the + input, `plus` and `minus` are the currents into its inputs in amperes, and `limit` is the largest output voltage.
// The equations hold the two inputs equal whichever way round they are drawn. So at the end all outputs are held and moved
// by 1 V, one at a time. That tells which way each output would go after a small disturbance, and the disturbance has to
// die out. Anything else is refused, because real op-amps would go to their limits. `held` fixes the output of an
// op-amp, and the last two arguments are for these checks.
// Currents come back in mA. The current at an arrow is positive when it flows the way the arrow points.
exports.solve=(spec,other={},held={},checked=true,clamped=[])=>{
    const parent=new Map(),find=a=>{if(!parent.has(a))parent.set(a,a);while(parent.get(a)!==a)a=parent.get(a);return a;},join=(a,b)=>parent.set(find(a),find(b));
    const at=(x,y)=>x+','+y,parts=spec.parts.map(p=>({...p,pins:pinsOf(p)})),arrows=spec.arrows||[];
    const points=[...parts.flatMap(p=>p.pins.map(q=>[q.x,q.y])),...spec.wires.flatMap(w=>[w[0],w[w.length-1]]),...(spec.dots||[]),...(spec.opens||[])];
    const on=([x,y],a,b)=>Math.abs((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))<1e-9&&x>=Math.min(a[0],b[0])&&x<=Math.max(a[0],b[0])&&y>=Math.min(a[1],b[1])&&y<=Math.max(a[1],b[1]);
    const cut=arrows.map(()=>0);
    for(const wire of spec.wires)for(let k=1;k<wire.length;k++){
        const a=wire[k-1],b=wire[k],along=p=>(p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]);
        const stops=[a,b,...points.filter(p=>on(p,a,b))].map(p=>({s:along(p),in:at(...p),out:at(...p)}));
        arrows.forEach((r,n)=>{
            if(!on([r.x,r.y],a,b))return;
            const [dx,dy]=DIRECTIONS[r.dir],way=Math.sign(dx*(b[0]-a[0])+dy*(b[1]-a[1]));
            assert(way,'an arrow lies across its wire in: '+spec.title);
            cut[n]++;stops.push({s:along([r.x,r.y]),in:'arrow '+n+(way>0?' tail':' head'),out:'arrow '+n+(way>0?' head':' tail')});
        });
        stops.sort((p,q)=>p.s-q.s);
        for(let j=1;j<stops.length;j++)join(stops[j-1].out,stops[j].in);
    }
    cut.forEach(n=>assert.equal(n,1,'an arrow does not lie on one wire in: '+spec.title));
    const grounds=parts.filter(p=>p.key==='ground').map(p=>at(p.pins[0].x,p.pins[0].y)),opamps=[],inputs=[];
    if(other.ports)grounds.push('ground');
    grounds.slice(1).forEach(g=>join(grounds[0],g));
    // Kirchhoff's current law at each node, plus one equation for each source, ammeter and arrow.
    const pair=p=>p.pins.map(q=>find(at(q.x,q.y))),fixed=[],resistors=[];
    for(const p of parts){
        if(p.key==='ground')continue;
        if(p.key==='port'){
            const V=(other.ports||{})[p.label];
            assert(V!==undefined,'nothing says what the port '+p.label+' is at in: '+spec.title);
            if(V!==null)fixed.push({port:p.label,a:find(at(p.pins[0].x,p.pins[0].y)),b:find('ground'),V});
            continue;
        }
        if(p.key==='opamp'){
            const {offset=0,plus=0,minus=0}=other.opamp||{},pin=name=>{const q=p.pins.find(x=>x.name===name);return find(at(q.x,q.y));};
            const n=opamps.push({out:pin('out'),plus:pin('in_pos'),minus:pin('in_neg')})-1;
            inputs.push([pin('in_pos'),plus],[pin('in_neg'),minus]);
            fixed.push({a:pin('out'),b:find(grounds[0]),V:held[n]??offset,minus:n in held?null:pin('in_neg'),plus:pin('in_pos')});
            continue;
        }
        const [a,b]=pair(p),R=ohms(p.value)??other[p.key+(p.letter||'')];
        if(p.key==='battery'||p.key==='vsource'){const m=String(p.label).match(/^([\d.]+) V$/),V=m?+m[1]:other.source;assert(V,'a source without a voltage in: '+spec.title);fixed.push({p,a,b,V});}
        else if(p.key==='meter'&&p.letter==='A')fixed.push({p,a,b,V:0});
        else{assert(R!=null,'no resistance for '+p.key+' '+(p.label||'')+' in: '+spec.title);resistors.push({p,a,b,R});}
    }
    arrows.forEach((r,n)=>fixed.push({arrow:n,a:find('arrow '+n+' tail'),b:find('arrow '+n+' head'),V:0}));
    const zero=find(grounds[0]||(fixed[0]?fixed[0].b:resistors[0].b)),names=[...new Set([...[...fixed,...resistors].flatMap(e=>[e.a,e.b]),...inputs.map(e=>e[0])])].filter(n=>n!==zero);
    const N=names.length,size=N+fixed.length,M=Array.from({length:size},()=>Array(size+1).fill(0)),row=n=>names.indexOf(n);
    for(let k=0;k<N;k++)M[k][k]+=1e-15;
    for(const {a,b,R} of resistors){const g=1/R,i=row(a),j=row(b);if(i>=0)M[i][i]+=g;if(j>=0)M[j][j]+=g;if(i>=0&&j>=0){M[i][j]-=g;M[j][i]-=g;}}
    fixed.forEach(({a,b,V},k)=>{const i=row(a),j=row(b);if(i>=0){M[i][N+k]+=1;M[N+k][i]+=1;}if(j>=0){M[j][N+k]-=1;M[N+k][j]-=1;}M[N+k][size]=V;});
    // The output of an op-amp takes the voltage that sets its inputs. So its equation is about them, and not about the output.
    fixed.forEach(({minus,plus,V},k)=>{if(minus==null)return;M[N+k].fill(0);if(row(minus)>=0)M[N+k][row(minus)]+=1;if(row(plus)>=0)M[N+k][row(plus)]-=1;M[N+k][size]=V;});
    for(const [n,amps] of inputs)if(row(n)>=0)M[row(n)][size]-=amps;
    for(let c=0;c<size;c++){
        let best=c;for(let r=c+1;r<size;r++)if(Math.abs(M[r][c])>Math.abs(M[best][c]))best=r;
        assert(Math.abs(M[best][c])>1e-18,'the drawing has no single solution: '+spec.title);
        [M[c],M[best]]=[M[best],M[c]];
        for(let r=0;r<size;r++)if(r!==c){const f=M[r][c]/M[c][c];if(f)for(let k=c;k<=size;k++)M[r][k]-=f*M[c][k];}
    }
    const X=M.map((r,k)=>r[size]/r[k]),V=n=>n===zero?0:X[row(n)],tidy=x=>+x.toFixed(6);
    // An op-amp whose feedback asks for more than its limit stays at the limit.
    const beyond=opamps.findIndex((u,n)=>!(n in held)&&Math.abs(V(u.out))>(other.opamp||{}).limit);
    if(beyond>=0)return exports.solve(spec,other,{...held,[beyond]:Math.sign(V(opamps[beyond].out))*other.opamp.limit},checked,[...clamped,beyond]);
    if(checked&&opamps.length){
        clamped.forEach(n=>assert((V(opamps[n].plus)-V(opamps[n].minus)+((other.opamp||{}).offset||0))*held[n]>0,'an op-amp is at the wrong limit in: '+spec.title));
        const free=opamps.map((u,n)=>n).filter(n=>!(n in held)),open={...other,opamp:{...other.opamp,limit:undefined}};
        const gaps=moved=>{const r=exports.solve(spec,open,{...held,...Object.fromEntries(free.map(n=>[n,V(opamps[n].out)+(n===moved?1:0)]))},false).opamps;return free.map(n=>r[n].plus-r[n].minus);};
        const rest=gaps(),pull=free.map(n=>gaps(n).map((x,k)=>x-rest[k])),h=1e-3/Math.max(1e-9,...pull.flat().map(Math.abs));
        // Squaring the step 50 times looks very far ahead.
        let step=free.map((n,i)=>free.map((m,j)=>(i===j?1:0)+h*pull[j][i]));
        for(let k=0;k<50&&step.flat().every(x=>Math.abs(x)<1e9);k++)step=step.map(r=>r.map((x,j)=>r.reduce((t,y,m)=>t+y*step[m][j],0)));
        assert(step.flat().every(x=>Math.abs(x)<1e-6),'an op-amp has no negative feedback in: '+spec.title);
    }
    const across={},through={};
    for(const {p,a,b,R} of resistors){const name=p.label||p.key;across[name]=tidy(Math.abs(V(a)-V(b)));through[name]=tidy(Math.abs(V(a)-V(b))/R*1000);}
    // A source delivers the current that leaves its plus end.
    fixed.forEach((f,k)=>{if(f.p)through[f.p.letter||f.p.label]=tidy((f.p.key==='meter'?1:-1)*X[N+k]*1000);});
    return {opamps:opamps.map(u=>({plus:V(u.plus),minus:V(u.minus)})),across,through,arrows:arrows.map((r,n)=>tidy(X[N+fixed.findIndex(f=>f.arrow===n)]*1000)),at:(x,y)=>tidy(V(find(at(x,y))))};
};
