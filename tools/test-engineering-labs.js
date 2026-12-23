'use strict';
// Every slider setting of the labs outside Modules 31 and 32, against a second method.
// None of these checks repeats the arithmetic in the lesson.
const {verify}=require('./test-astra-module-31');
const assert=require('node:assert/strict');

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
    }
],13);

const verdicts=new Set();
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
    }
],25);
assert.deepEqual([...verdicts].sort(),[false,true],'The motor lab needs settings that work and settings that fail');
