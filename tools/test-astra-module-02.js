'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(2, {"5":[2,1],"6":[1,2,1],"7":[1,2],"8":[1,1],"9":[1,1,1],"10":[1,1,1],"11":[2,2],"12":[1,1],"13":[2]});
    const verify = require('assert');
    const parts = key => panels.get(key).spec.parts;
    const diode = key => parts(key).find(p=>p.key==='diode');
    verify.equal(diode('2-5-1-2').rotate||0,0);
    verify.equal(diode('2-5-2-1').rotate,180);
    verify.equal(diode('2-6-1-1').rotate||0,0);
    const howland = parts('2-9-2-1').filter(p=>p.key==='resistor');
    const k = name => Number.parseFloat(howland.find(p=>p.label.startsWith(name+' ')).label.split(' ')[1]);
    verify.equal(k('Rf')/k('Rg'),(k('Rb')+k('Rs'))/k('Ra'));
    for (const vl of [-2,0,3]) {
        const vp=(k('Rb')*1+k('Ra')*vl)/(k('Ra')+k('Rb'));
        const vo=vp*(1+k('Rf')/k('Rg'));
        verify(Math.abs((vo-vl)/k('Rs')+(vp-vl)/k('Rb')-1)<1e-9);
    }
    verify.equal(parts('2-10-1-1').filter(p=>p.key==='comparator').length,2);
    verify.equal(parts('2-11-2-1').filter(p=>p.key==='capacitor').length,3);
    verify.equal(parts('2-13-1-1').filter(p=>p.key==='npn').length,2);
    verify.equal(parts('2-13-1-2').filter(p=>p.key==='npn').length,4);
    const {render}=require('./test-diagram-geometry');
    const file=n=>require('path').join(__dirname,'../lessons/module-02/lesson-'+n+'.html');
    for (const z of [0.3,0.7,1,1.4,2]) {
        const page=render(file(12),s=>s.replace(/(id="pll-zeta"[^>]*value=")0\.7"/,'$1'+z+'"'),true);
        const el=id=>page.document.getElementById('pll-'+id);
        const hz=parseFloat(el('wn').textContent);
        const r=1000/hz;
        verify(Math.abs(Math.hypot(1,2*z*r)/(r*r)-1)<0.005,'unity loop gain at crossover');
        verify(Math.abs(parseFloat(el('pm').textContent)-Math.atan2(2*z*r,1)*180/Math.PI)<0.1);
        const plot=el('response').innerHTML;
        verify.match(plot,/data-mark="trace-0"/);
        verify.doesNotMatch(plot,/NaN|Infinity/);
        if (z===1) verify.match(plot,/60\.2 107\b/,'critically damped response reaches target at ωn t = 1');
    }
    for(const R of [100,1e4,1e7]) {
        const page=render(file('07'),s=>s.replace('id="gyr-r" value="10k"','id="gyr-r" value="'+R+'"'),true);
        const el=id=>page.document.getElementById('gyr-'+id);
        verify(Math.abs(Number(el('q').textContent)-2*Math.PI*1000*R*1e-7)<0.006);
        verify.match(el('response').innerHTML,/data-mark="trace-2"/);
    }
    // The in-amp drawing has to be the circuit its build table describes. U3's two
    // inputs once ran down one line, which every check that names pins let through.
    const {netsOf,partsOf,paths}=require('./drawn-circuit');
    const lesson=render(file('02'),undefined,true), inamp=lesson.figures.get('inamp-schematic');
    const html=require('fs').readFileSync(file('02'),'utf8').replace(/&nbsp;/g,' '), rows=new Map();
    for (const [,name,cell] of html.matchAll(/<tr><td class="mono">(\w+)(?: \((?:(?!<\/td>).)*\))?<\/td>(?:<td>(?:(?!<\/td>).)*<\/td>){2}<td>((?:(?!<\/td>).)*)<\/td><\/tr>/g))
        rows.set(name,[...cell.matchAll(/class="mono">(\w+)</g)].map(m=>m[1]));
    // The drawing's parts in the order they are listed, by their names in the table.
    const order=['VIN_P','VIN_M','U1','U2','R2','R1','R3','R6','R4','R7','R5','VREF','U3',null];
    const match=figure=>{
        const net=netsOf(figure), seen=new Map(), shown=partsOf(figure);
        verify.equal(shown.length,order.length);
        shown.forEach((p,i)=>{
            const t=p.terminals, pins=order[i]===null?[t.a]:/^U/.test(order[i])?[t.in_pos,t.in_neg,t.out]:p.type==='port'?[t.a]:[t.a,t.b];
            const names=order[i]===null?['vout']:rows.get(order[i]);
            const nets=pins.map(net), straight=names.every((n,k)=>!seen.has(n)||seen.get(n)===nets[k]);
            (straight||p.type!=='resistor'?nets:nets.reverse()).forEach((n,k)=>{
                verify(n!==null,order[i]+' is not wired');
                if (seen.has(names[k])) verify.equal(seen.get(names[k]),n,order[i]+' is not on '+names[k]); else seen.set(names[k],n);
            });
        });
        verify.equal(new Set(seen.values()).size,seen.size,'two nodes of the table are one net in the drawing');
    };
    match(inamp);
    const u3=partsOf(inamp)[12].terminals;
    verify.throws(()=>match({spec:{...inamp.spec,wires:[...inamp.spec.wires,[[u3.in_pos.x,u3.in_pos.y],[u3.in_neg.x,u3.in_neg.y]]]}}));
    // One active arm, below V+, so a rise in that arm raises V+ by about Vexc·ΔR/(4R).
    const bridge=lesson.figures.get('bridge-schematic'), arm=bridge.spec.parts.filter(p=>p.label==='R + ΔR');
    verify.equal(arm.length,1);
    const at=netsOf(bridge), part=partsOf(bridge).find(p=>p.label==='R + ΔR');
    // V+ is the wire that ends on the amplifier's edge beside its printed name IN+.
    const amp=bridge.spec.blocks.find(b=>b.label==='In-amp'), named=bridge.spec.texts.find(t=>t.text==='IN+');
    const input=bridge.spec.wires.flatMap(w=>[w[0],w.at(-1)]).filter(([x,y])=>x===amp.x-amp.w/2&&Math.abs(y-named.y)<12);
    verify.equal(input.length,1);
    verify.equal(at(part.terminals.a),at({x:input[0][0],y:input[0][1]}),'the active arm hangs from V+');
    verify.equal(at(part.terminals.b),at(partsOf(bridge).find(p=>p.type==='ground').terminals.gnd));
    verify.match(html,/V<sub>exc<\/sub> × \(ΔR\/R\) \/ 4/);
    console.log('Module 02 verified',panels.size,'rendered panels');
}
