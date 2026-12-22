'use strict';
const {verify}=require('./test-astra-module-31');
verify(32,[
    (s,f)=>{
        const unsigned=s<0?s+256:s;
        return [unsigned,s*2**(-f),2**(-f)];
    },
    (pair,c)=>[Number(pair>0&&!c),Number(pair>0&&!c),Number(pair>=2||pair===1&&!c)],
    (a,b)=>{
        const signed=n=>n>=8?n-16:n;
        const sum=signed(a)+signed(b);
        return [(a+b)%16,Number(a+b>=16),Number(sum>7||sum< -8),sum];
    },
    (off,on)=>{
        let low=0;
        for(let t=0.5;t<10;t++)if(!(t<off||t>=on))low++;
        return [low,0];
    },
    (n,clear)=>Array.from({length:11},(_,i)=>i<clear?i%n:(i-clear)%n),
    (mask,address)=>{
        const table=mask.toString(2).padStart(8,'0').split('').reverse().map(Number);
        const errors=table.filter((b,i)=>b!==Number(i.toString(2).split('1').length>2)).length;
        return [table[address],errors,...table];
    },
    (word,used)=>{
        const bits=word.toString(2).padStart(6,'0').slice(0,used);
        const states=Array.from(bits,(_,i)=>{const s=bits.slice(0,i+1);return s.endsWith('10')?2:s.endsWith('1')?1:0});
        const pulses=Array.from(bits,(_,i)=>Number(bits.slice(0,i+1).endsWith('101')));
        return [pulses.filter(Boolean).length,...states,...pulses];
    },
    (d,s)=>[3.9+s-d,0.2-s]
]);
