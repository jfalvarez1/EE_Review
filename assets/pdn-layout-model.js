/* Lumped, small-signal teaching model. No package or PCB parasitic is inferred. */
(function (root) {
    'use strict';
    const inv = z => { const d = z.re * z.re + z.im * z.im; return { re: z.re / d, im: -z.im / d }; };
    const abs = z => Math.hypot(z.re, z.im);
    function branch(f, c, r, l) {
        if (!(f > 0 && c > 0 && r > 0 && l >= 0)) throw new RangeError('Positive frequency, capacitance and ESR; nonnegative inductance required');
        return { re: r, im: 2 * Math.PI * f * l - 1 / (2 * Math.PI * f * c) };
    }
    function bank(f, caps, r, l, shared = 0) {
        if (!caps.length || !(shared >= 0)) throw new RangeError('Nonempty bank and nonnegative shared inductance required');
        const y = caps.map(c => inv(branch(f, c, r, l))).reduce((a,b) => ({ re:a.re+b.re, im:a.im+b.im }), {re:0,im:0});
        const z = inv(y);
        return { re:z.re, im:z.im + 2 * Math.PI * f * shared };
    }
    function compare({retention=1, esr=.01, mounted=1e-9, shared=0}={}) {
        if (!(retention > 0 && retention <= 1)) throw new RangeError('Retention must be in (0,1]');
        return [
            {label:'A: 3 × 10 µF', caps:[10e-6,10e-6,10e-6]},
            {label:'B: 10 / 1 / 0.1 µF', caps:[10e-6,1e-6,.1e-6]},
            {label:'C: 3 × 3.7 µF', caps:[3.7e-6,3.7e-6,3.7e-6]}
        ].map(x => ({...x, total:x.caps.reduce((a,b)=>a+b)*retention,
            z:f=>bank(f,x.caps.map(c=>c*retention),esr,mounted,shared)}));
    }
    const api = { inv, abs, branch, bank, compare };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.PDN = api;
    if (!root.AD) return;
    api.bankDiagram = function(host,shared=false) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 350, height: 325,
            title: 'Three series R, L and C branches in parallel across an AC source.' + (shared ? ' Lshared lies between the source and all three.' : '') + ' R is the ESR, L the mounted ESL and C the effective capacitance of each capacitor.',
            parts: [
                { key: 'acsource', x: 40, y: 165, label: 'VAC', value: 'AC 1 V', labelPos: 'right' },
                { key: 'ground', x: 40, y: 280 },
                ...(shared ? [{ key: 'inductor', x: 85, y: 55, label: 'Lshared', labelPos: 'top', labelDy: 10, labelDx: 4 }] : []),
                { key: 'resistor', x: 135, y: 105, rotate: 90, label: 'R1', labelPos: 'right' },
                { key: 'inductor', x: 135, y: 170, rotate: 90, label: 'L1', labelPos: 'right', labelDx: -2 },
                { key: 'capacitor', x: 135, y: 235, rotate: 90, label: 'C1', labelPos: 'right', labelDx: 8 },
                { key: 'ground', x: 135, y: 280 },
                { key: 'resistor', x: 215, y: 105, rotate: 90, label: 'R2', labelPos: 'right' },
                { key: 'inductor', x: 215, y: 170, rotate: 90, label: 'L2', labelPos: 'right', labelDx: -2 },
                { key: 'capacitor', x: 215, y: 235, rotate: 90, label: 'C2', labelPos: 'right', labelDx: 8 },
                { key: 'ground', x: 215, y: 280 },
                { key: 'resistor', x: 295, y: 105, rotate: 90, label: 'R3', labelPos: 'right' },
                { key: 'inductor', x: 295, y: 170, rotate: 90, label: 'L3', labelPos: 'right', labelDx: -2 },
                { key: 'capacitor', x: 295, y: 235, rotate: 90, label: 'C3', labelPos: 'right', labelDx: 8 },
                { key: 'ground', x: 295, y: 280 }
            ],
            wires: [
                ...(shared ? [[[40,140],[40,55],[60,55]], [[110,55],[295,55],[295,80]]] : [[[40,140],[40,55],[295,55],[295,80]]]), [[40,190],[40,270]], [[135,55],[135,80]],
                [[215,55],[215,80]], [[135,130],[135,145]], [[135,195],[135,210]], [[135,260],[135,270]],
                [[215,130],[215,145]], [[215,195],[215,210]], [[215,260],[215,270]], [[295,130],[295,145]],
                [[295,195],[295,210]], [[295,260],[295,270]]
            ],
            dots: [[135,55], [215,55]],
            texts: [{ x: 36, y: 42, text: 'Port', size: 12 }, { x: 175, y: 312, text: 'R: ESR.  L: mounted ESL.  C: effective C.', size: 12 }]
        });
    };
    api.buckDiagram = function(host) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 372, height: 450,
            title: 'Buck converter with its capacitors. Cin joins VIN to PGND. Cout and the divider Rtop and Rbot sit after L. Cff is across Rtop. Rpath and Lpath lead to the load rail, where Clocal sits.',
            parts: [
                { key: 'port', x: 24, y: 25, rotate: 270, label: 'VIN', labelPos: 'right' },
                { key: 'capacitor', x: 24, y: 125, rotate: 90, label: 'Cin', labelPos: 'right', labelDx: 4 },
                { key: 'ground', x: 101, y: 260 },
                { key: 'inductor', x: 165, y: 65, label: 'L', labelPos: 'top', labelDy: 10 },
                { key: 'capacitor', x: 196, y: 125, rotate: 90, label: 'Cout', labelPos: 'left', labelDx: -6 },
                { key: 'ground', x: 196, y: 167 },
                { key: 'resistor', x: 258, y: 115, rotate: 90, label: 'Rtop', labelPos: 'left', labelDx: 5 },
                { key: 'capacitor', x: 300, y: 115, rotate: 90, label: 'Cff', labelPos: 'right', labelDx: 6 },
                { key: 'resistor', x: 258, y: 250, rotate: 90, label: 'Rbot', labelPos: 'left' },
                { key: 'ground', x: 258, y: 295 },
                { key: 'resistor', x: 350, y: 225, rotate: 90, label: 'Rpath', labelPos: 'left' },
                { key: 'inductor', x: 350, y: 285, rotate: 90, label: 'Lpath', labelPos: 'left', labelDx: 2 },
                { key: 'capacitor', x: 350, y: 385, rotate: 90, label: 'Clocal', labelPos: 'left', labelDx: -8 },
                { key: 'ground', x: 350, y: 430 },
                { key: 'port', x: 300, y: 335, rotate: 180, label: 'Load rail', labelPos: 'left', labelDy: 10 }
            ],
            blocks: [
                { x: 101, y: 132.5, w: 62, h: 185 }
            ],
            wires: [
                [[24,40],[24,100]], [[24,65],[70,65]], [[24,150],[24,240],[101,240]], [[101,225],[101,250]],
                [[132,65],[140,65]], [[190,65],[350,65],[350,200]], [[196,65],[196,100]], [[196,150],[196,157]],
                [[258,65],[258,90]], [[300,65],[300,90]], [[258,140],[258,225]], [[300,140],[300,160],[258,160]],
                [[132,190],[258,190]], [[258,275],[258,285]], [[350,250],[350,260]], [[350,310],[350,360]],
                [[315,335],[350,335]], [[350,410],[350,420]]
            ],
            dots: [[24,65], [101,240], [196,65], [258,65], [300,65], [258,160], [258,190], [350,335]],
            texts: [{ x: 101, y: 134, text: 'Buck IC', size: 12, weight: 'bold' }, { x: 75, y: 69, text: 'VIN', size: 12, anchor: 'start' }, { x: 127, y: 69, text: 'SW', size: 12, anchor: 'end' }, { x: 127, y: 194, text: 'FB', size: 12, anchor: 'end' }, { x: 101, y: 219, text: 'PGND', size: 12 }, { x: 258, y: 52, text: 'VOUT sense', size: 12 }]
        });
    };
    api.mountDiagram = function(host) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 372, height: 215,
            title: 'A PMIC with two power ports. Cin A joins VIN to its PGND. Cin B joins Rail B to its own PGND. Each capacitor closes its own local loop.',
            parts: [
                { key: 'port', x: 62, y: 30, rotate: 270, label: 'Supply A', labelPos: 'right' },
                { key: 'port', x: 310, y: 30, rotate: 270, label: 'Supply B', labelPos: 'left' },
                { key: 'capacitor', x: 62, y: 115, rotate: 90, label: 'Cin A', labelPos: 'left', labelDx: -8 },
                { key: 'capacitor', x: 310, y: 115, rotate: 90, label: 'Cin B', labelPos: 'right', labelDx: 8 },
                { key: 'ground', x: 62, y: 188 },
                { key: 'ground', x: 310, y: 188 }
            ],
            blocks: [
                { x: 186, y: 115, w: 144, h: 120 }
            ],
            wires: [
                [[62,45],[62,90]], [[62,72],[114,72]], [[62,140],[62,178]], [[62,158],[114,158]], [[310,45],[310,90]],
                [[310,72],[258,72]], [[310,140],[310,178]], [[310,158],[258,158]]
            ],
            dots: [[62,72], [62,158], [310,72], [310,158]],
            texts: [{ x: 186, y: 119, text: 'PMIC / BGA', size: 12, weight: 'bold' }, { x: 119, y: 76, text: 'VIN', size: 12, anchor: 'start' }, { x: 119, y: 162, text: 'PGND', size: 12, anchor: 'start' }, { x: 253, y: 76, text: 'Rail B', size: 12, anchor: 'end' }, { x: 253, y: 162, text: 'PGND', size: 12, anchor: 'end' }]
        });
    };
    api.distributionDiagram = function(host) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 368, height: 300,
            title: 'A 1 V source with Rreg feeds a 100 µF bulk capacitor. Rpath and Lpath lead to the load port, where a local capacitor and the load current sit. Each capacitor has its ESR and ESL in series.',
            parts: [
                { key: 'vsource', x: 25, y: 165, label: 'VREG', value: '1 V', labelPos: 'right' },
                { key: 'resistor', x: 75, y: 55, label: 'Rreg', value: '5 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'resistor', x: 150, y: 55, label: 'Rpath', value: '5 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'inductor', x: 208, y: 55, label: 'Lpath', labelPos: 'top', labelDy: 12 },
                { key: 'resistor', x: 106, y: 110, rotate: 90, label: 'ESR', value: '10 mΩ', labelPos: 'right' },
                { key: 'inductor', x: 106, y: 170, rotate: 90, label: 'ESL', value: '1 nH', labelPos: 'right', labelDx: -2 },
                { key: 'capacitor', x: 106, y: 230, rotate: 90, label: 'Bulk', value: '100 µF', labelPos: 'right', labelDx: 8 },
                { key: 'resistor', x: 262, y: 110, rotate: 90, label: 'ESR', value: '10 mΩ', labelPos: 'left' },
                { key: 'inductor', x: 262, y: 170, rotate: 90, label: 'ESL', value: '1 nH', labelPos: 'left', labelDx: 2 },
                { key: 'capacitor', x: 262, y: 230, rotate: 90, label: 'Clocal', value: 'swept', labelPos: 'left', labelDx: -8 },
                { key: 'isource', x: 335, y: 165, rotate: 180, label: 'Load', value: '0–4 A', labelPos: 'left' },
                { key: 'ground', x: 25, y: 280 },
                { key: 'ground', x: 106, y: 280 },
                { key: 'ground', x: 262, y: 280 },
                { key: 'ground', x: 335, y: 280 }
            ],
            wires: [
                [[25,140],[25,55],[50,55]], [[100,55],[125,55]], [[175,55],[183,55]], [[233,55],[335,55],[335,140]],
                [[106,55],[106,85]], [[262,55],[262,85]], [[106,135],[106,145]], [[106,195],[106,205]],
                [[262,135],[262,145]], [[262,195],[262,205]], [[25,190],[25,270]], [[106,255],[106,270]],
                [[262,255],[262,270]], [[335,190],[335,270]]
            ],
            dots: [[106,55], [262,55]],
            texts: [{ x: 292, y: 42, text: 'Load port', size: 12 }]
        });
    };
    api.placementTestDiagram = function(host) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 360, height: 360,
            title: 'Test circuit for the placement study. A 1 V source feeds the load port through Rsource and Lsource. The extracted copper loop is in series with the ESR, the ESL and Clocal. The load current steps from 0 to 2 A.',
            parts: [
                { key: 'vsource', x: 32, y: 165, label: 'VREG', value: '1 V', labelPos: 'right' },
                { key: 'resistor', x: 85, y: 55, label: 'Rsource', value: '20 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'inductor', x: 147, y: 55, label: 'Lsource', value: '20 nH', labelPos: 'top', labelDy: -3 },
                { key: 'resistor', x: 205, y: 160, rotate: 90, label: 'ESR', value: '10 mΩ', labelPos: 'left' },
                { key: 'inductor', x: 205, y: 220, rotate: 90, label: 'ESL', value: '0.3 nH', labelPos: 'left', labelDx: 2 },
                { key: 'capacitor', x: 205, y: 280, rotate: 90, label: 'Clocal', value: '10 µF', labelPos: 'left', labelDx: -8 },
                { key: 'isource', x: 292, y: 165, rotate: 180, label: 'Load', value: '0–2 A', labelPos: 'right' },
                { key: 'ground', x: 32, y: 210 },
                { key: 'ground', x: 205, y: 330 },
                { key: 'ground', x: 292, y: 210 }
            ],
            blocks: [
                { x: 205, y: 105, w: 112, h: 36, label: 'Extracted loop' }
            ],
            wires: [
                [[32,140],[32,55],[60,55]], [[110,55],[122,55]], [[172,55],[292,55],[292,140]], [[205,55],[205,87]],
                [[205,123],[205,135]], [[205,185],[205,195]], [[205,245],[205,255]], [[205,305],[205,320]],
                [[32,190],[32,200]], [[292,190],[292,200]]
            ],
            dots: [[205,55]],
            texts: [{ x: 256, y: 42, text: 'Load port', size: 12 }]
        });
    };
    api.treeDiagram = function(host) {
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 350, height: 245,
            title: 'Power tree. The input bus feeds a multiphase regulator for the core load and an LDO followed by a load switch.',
            parts: [
                { key: 'port', x: 298, y: 220, rotate: 90, label: 'Switched domain', labelPos: 'left' }
            ],
            blocks: [
                { x: 41, y: 105, w: 74, h: 46, label: 'Input bus' },
                { x: 170, y: 50, w: 116, h: 54, label: 'N-phase VR', sub: 'or TLVR' },
                { x: 170, y: 160, w: 116, h: 44, label: 'LDO' },
                { x: 298, y: 50, w: 84, h: 44, label: 'Core load' },
                { x: 298, y: 160, w: 84, h: 44, label: 'Load switch' }
            ],
            wires: [
                [[78,105],[92,105]], [[92,105],[92,50],[112,50]], [[92,105],[92,160],[112,160]], [[228,50],[256,50]],
                [[228,160],[256,160]], [[298,182],[298,205]]
            ],
            dots: [[92,105]],
            arrows: [{ x: 106, y: 50, dir: 'E' }, { x: 106, y: 160, dir: 'E' }, { x: 250, y: 50, dir: 'E' }, { x: 250, y: 160, dir: 'E' }]
        });
    };
    api.plot = function(canvas,curves) {
        root.AD.circuitPlot(canvas,{xMin:1e3,xMax:1e8,yMin:-3,yMax:curves.length>3?4:2,xLabel:'Frequency (Hz)',yLabel:'Impedance (Ω)',log:true,yPowers:true,
            curves:curves.map((c,i)=>({label:c.label,color:['#6ee7ff','#34d399','#ffce71','#fb7185'][i%4],fn:f=>Math.log10(abs(c.z(f)))}))});
    };
    api.initCompare = function() {
        api.bankDiagram('pdn-bank',true);
        const ids=['pdn-retain','pdn-esr','pdn-mounted','pdn-shared','pdn-target'];
        function update(){
            const v=ids.map(id=>Number(document.getElementById(id).value));
            const good=v.every(Number.isFinite)&&v[0]>0&&v[0]<=100&&v[1]>0&&v[2]>=0&&v[3]>=0&&v[4]>0;
            document.getElementById('pdn-error').textContent=good?'':'Enter positive retention (up to 100%), ESR and target; inductances may be zero.';
            if(!good)return;
            const curves=compare({retention:v[0]/100,esr:v[1]/1000,mounted:v[2]*1e-9,shared:v[3]*1e-9});
            api.plot(document.getElementById('pdn-canvas'),curves);
            const rows=[1e4,1e5,1e6,3e6,1e7,1e8].map(f=>'<tr><td>'+f.toExponential(0)+'</td>'+curves.map(c=>'<td>'+ (abs(c.z(f))*1000).toFixed(2)+'</td>').join('')+'</tr>');
            document.getElementById('pdn-samples').innerHTML=rows.join('');
            document.getElementById('pdn-totals').textContent=curves.map(c=>c.label+': '+(c.total*1e6).toFixed(2)+' µF effective').join(' · ');
            const sweep=Array.from({length:1001},(_,i)=>{const f=1e3*1e5**(i/1000);return [f,...curves.map(c=>abs(c.z(f)))];});
            document.getElementById('pdn-peaks').textContent=curves.map((c,i)=>{
                const z=Math.max(...sweep.filter(r=>r[0]>=1e5&&r[0]<=1e7).map(r=>r[i+1]));
                return c.label+': highest '+(z*1000).toFixed(1)+' mΩ ('+(z<=v[4]/1000?'within':'above')+' target)';
            }).join(' · ');
            const csv='# Calculated isolated bank, not measured PCB data\n# retention='+v[0]+'%, ESR='+v[1]+' mOhm, mounted_L='+v[2]+' nH, shared_L='+v[3]+' nH\nfrequency_Hz,A_ohm,B_ohm,C_ohm\n'+sweep.map(r=>r.join(',')).join('\n');
            document.getElementById('pdn-csv').href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
        }
        ids.forEach(id=>document.getElementById(id).addEventListener('input',update));update();
    };
})(typeof window !== 'undefined' ? window : globalThis);
