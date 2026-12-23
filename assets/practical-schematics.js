// Shared lesson templates. Sources and omitted implementation details belong
// in adjacent HTML captions, keeping labels clear of component bodies.
(function(){
const S=AD.Schematic;
function make(host,w=760,h=400){host.innerHTML='';return S.create(host,{width:w,height:h});}
function block(s,x,y,w,h,title,pins=[]){
    s.rect(x,y,w,h,{fill:'none',stroke:S.COLORS.component});s.text(x+w/2,y+h/2,title,{size:13,bold:true});
    pins.forEach(([px,py,t,dx=0,dy=-12])=>{s.nodeRegistry.register(px,py,null,'pin');if(t)s.text(px+dx,py+dy,t,{size:10});});
}
S.currentSenseTemplate=function(host,low=false,bidirectional=false){
    const s=make(host,760,460),y=low?160:90;
    s.voltageSource(65,250,'vertical',{label:'Vbus'});s.ground(65,300);
    if(low){s.wire([[65,250],[65,55],[155,55],[155,80]]);s.resistor(155,80,'vertical',{label:'Load'});s.wire([[155,130],[155,y],[250,y]]);}
    else{s.wire([[65,250],[65,y],[250,y]]);}
    s.resistor(250,y,'horizontal',{label:'Rsense'});s.wire([[300,y],[610,y]]);
    if(low){s.wire([[610,y],[610,200]]);s.ground(610,200);}
    else{s.wire([[610,y],[610,130]]);if(bidirectional)s.voltageSource(610,130,'vertical',{label:'Battery'});else s.resistor(610,130,'vertical',{label:'Load'});s.wire([[610,180],[610,200]]);s.ground(610,200);}
    // Separate Kelvin taps, terminating at IN+ and IN−.
    s.junction(220,y);s.junction(340,y);s.wire([[220,y],[220,220],[250,220],[250,270]]);s.wire([[340,y],[340,235],[365,235],[365,270]]);
    block(s,210,270,200,115,'INA181',[[250,270,'IN+',0,18],[365,270,'IN−',0,18],[305,270,'VS',0,18],[410,330,'OUT',-23,-12],[250,385,'GND',0,-12],[365,385,'REF',0,-12]]);
    s.wire([[305,270],[305,240]]);s.vcc(305,240,{label:'Vs'});s.wire([[410,330],[625,330]]);s.nodeLabel(625,330,'Vout');
    s.wire([[250,385],[250,420]]);s.ground(250,420);s.wire([[365,385],[365,420]]);if(bidirectional)s.nodeLabel(365,420,'Vref',{dy:20});else s.ground(365,420);
    s.capacitor(540,365,'vertical',{label:'Cbypass',value:'0.1 µF'});s.vcc(540,365,{label:'Vs'});s.ground(540,415);
    s.finalize();return s;
};
S.buckLedTemplate=function(host){
    const s=make(host,790,410);
    s.voltageSource(65,215,'vertical',{label:'Vin'});s.wire([[65,215],[65,65],[245,65],[245,100]]);s.ground(65,265);
    s.pmos(225,130,{label:'Q1'});s.wire([[245,160],[245,195],[400,195]]);s.nodeLabel(315,195,'SW');
    s.wire([[205,130],[130,130]]);s.nodeLabel(130,130,'Gate drive');
    s.inductor(400,195,'horizontal',{label:'L1'});s.wire([[450,195],[580,195],[580,215]]);
    s.diode(580,215,'vertical');s.text(610,242,'LED string',{anchor:'start',size:12});
    s.wire([[580,265],[580,290]]);s.resistor(580,290,'vertical',{label:'Rsense'});s.wire([[580,340],[580,370],[320,370]]);s.ground(320,370);
    s.junction(320,195);s.wire([[320,195],[320,270]]);s.diode(320,270,'vertical',{flip:true});s.text(345,296,'Dfreewheel',{anchor:'start',size:11});s.wire([[320,320],[320,370]]);
    s.junction(580,280);s.wire([[580,280],[710,280]]);s.nodeLabel(710,280,'Sense +');s.wire([[580,355],[710,355]]);s.junction(580,355);s.nodeLabel(710,355,'Sense −');
    // Photon arrows identify the series LED load, independent of power wiring.
    s.currentArrow(598,226,613,211);s.currentArrow(607,235,622,220);
    s.finalize();return s;
};
S.inputProtectionTemplate=function(host){
    const s=make(host,820,320);
    s.voltageSource(55,175,'vertical',{label:'Vin'});s.wire([[55,175],[55,90],[125,90]]);s.ground(55,225);
    block(s,125,75,65,30,'Fuse',[[125,90],[190,90]]);s.wire([[190,90],[240,90]]);
    s.diode(240,90,'horizontal');s.text(265,57,'Dreverse',{size:11,bold:true});s.wire([[290,90],[350,90],[440,90]]);
    s.junction(350,90);s.wire([[350,90],[350,175]]);block(s,320,175,60,55,'TVS',[[350,175],[350,230]]);s.wire([[350,230],[350,270]]);s.ground(350,270);
    s.inductor(440,90,'horizontal',{label:'Lfilter'});s.wire([[490,90],[560,90],[650,90]]);s.junction(560,90);s.wire([[560,90],[560,180]]);s.capacitor(560,180,'vertical',{label:'Cin'});s.wire([[560,230],[560,270]]);s.ground(560,270);
    block(s,650,65,120,75,'Regulator',[[650,90],[710,140],[770,90]]);s.wire([[710,140],[710,270]]);s.ground(710,270);s.wire([[770,90],[800,90]]);
    s.finalize();return s;
};
S.inampTemplate=function(host,device="AD8421"){
    const s=make(host,790,420);
    block(s,310,100,230,180,device,[[310,130,'+IN',24,0],[310,245,'−IN',24,0],[310,175,'RG',22,0],[310,205,'RG',22,0],[430,100,'+VS',0,18],[430,280,'−VS',0,-12],[490,280,'REF',0,-12],[540,190,'OUT',-23,-15]]);
    s.wire([[70,130],[145,130]]);s.resistor(145,130,'horizontal',{label:'Rin+'});s.wire([[195,130],[310,130]]);s.nodeLabel(70,130,'Vin+');
    s.wire([[70,245],[145,245]]);s.resistor(145,245,'horizontal',{label:'Rin−'});s.wire([[195,245],[310,245]]);s.nodeLabel(70,245,'Vin−');
    s.wire([[310,175],[260,175],[260,165],[215,165]]);s.resistor(215,165,'vertical');s.text(185,191,'Rg',{anchor:'end',size:11});s.wire([[215,215],[280,215],[280,205],[310,205]]);
    s.wire([[430,100],[430,60]]);s.vcc(430,60,{label:'+Vs'});s.wire([[430,280],[430,325]]);s.nodeLabel(430,325,'−Vs',{dy:20});s.wire([[490,280],[490,365]]);s.ground(490,365);
    s.wire([[540,190],[690,190],[690,245]]);s.nodeLabel(640,190,'Vout');s.resistor(690,245,'vertical',{label:'Load'});s.wire([[690,295],[690,365]]);s.ground(690,365);
    [80,170].forEach((x,i)=>{s.capacitor(x,325,'vertical');s.nodeLabel(x,325,i?'−Vs':'+Vs');s.ground(x,375);});s.text(125,407,'Local supply bypass',{size:11});s.finalize();return s;
};

S.hallElementTemplate=function(host){
    const s=make(host,740,330);
    s.rect(200,100,290,120,{fill:'none',stroke:S.COLORS.component});
    s.currentArrow(65,160,180,160,{label:'I →'});s.currentArrow(510,160,665,160);
    s.currentArrow(345,170,345,125);s.text(275,265,'Electron magnetic force ↑',{size:12});
    s.text(270,65,'B into page: × × × ×',{size:13});
    s.wire([[430,100],[430,40],[570,40]]);s.nodeLabel(570,40,'Vtop (−)');s.wire([[430,220],[430,290],[570,290]]);s.nodeLabel(570,290,'Vbottom (+)',{dy:22});
    s.text(230,123,'−',{size:18});s.text(270,123,'−',{size:18});s.text(230,207,'+',{size:18});s.text(270,207,'+',{size:18});
    s.finalize();return s;
};
S.esdClampTemplate=function(host){
    const s=make(host,720,340);
    s.nodeLabel(70,170,'Signal in');s.wire([[70,170],[200,170],[440,170]]);s.junction(200,170);
    s.diode(200,80,'vertical',{flip:true});s.wire([[200,130],[200,170],[200,210]]);s.diode(200,210,'vertical',{flip:true});s.wire([[200,80],[200,50]]);s.vcc(200,50,{label:'Clamp rail'});s.ground(200,260);
    s.text(235,110,'Dupper',{anchor:'start',size:11});s.text(235,238,'Dlower',{anchor:'start',size:11});
    block(s,440,140,145,95,'Protected IC',[[440,170],[510,235]]);s.wire([[510,235],[510,280]]);s.ground(510,280);s.finalize();return s;
};
S.simpleArchitecture=function(host,labels){
    const s=make(host,760,210);const w=140,gap=38,start=35;
    s.wire([[15,103],[35,103]]);s.nodeLabel(15,103,'In',{dx:0,dy:-16});s.nodeLabel(745,103,'Out',{dx:0,dy:-16});s.wire([[35+(labels.length-1)*(w+gap)+w,103],[745,103]]);
    labels.forEach((label,i)=>{const x=start+i*(w+gap);block(s,x,65,w,75,label,[[x,103],[x+w,103]]);if(i)s.wire([[x-gap,103],[x,103]],{arrow:'end'});});s.finalize();return s;
};
S.batteryProtectionTemplate=function(host){
        const s=AD.Schematic.create(host,{width:930,height:450});
        s.voltageSource(90,195,'vertical',{label:'Cell'});
        s.wire([[90,195],[90,60],[810,60]]);s.nodeLabel(90,60,'B+',{dy:-18});s.nodeLabel(810,60,'P+',{dy:-18});
        s.wire([[90,245],[90,380],[300,380],[300,360]]);s.nodeLabel(90,380,'B−',{dy:20});
        s.nmos(280,330,{label:'Q1'});s.nmos(560,330,{label:'Q2'});
        s.wire([[300,300],[580,300]]);
        s.wire([[580,360],[580,380],[810,380]]);s.nodeLabel(810,380,'P−',{dy:20});
        s.wire([[260,330],[200,330]]);s.nodeLabel(200,330,'DOUT',{dy:-18});
        s.wire([[540,330],[475,330]]);s.nodeLabel(475,330,'COUT',{dy:-18});
        // Equivalent internal body-diode paths: source (bottom) to drain (top).
        [360,640].forEach((x,i)=>{
            const qx=i?580:300;
            s.diode(x,305,'vertical',{flip:true});
            s.wire([[qx,300],[x,300],[x,305]]);
            s.wire([[x,355],[x,380],[qx,380]]);s.junction(qx,380);
        });
        s.rect(500,100,185,150,{fill:'none',stroke:'#6ee7ff'});
        s.text(592,82,'BQ2970',{bold:true});
        [[500,130,'BAT',18],[500,225,'VSS',18],[685,130,'V−',-18],[685,170,'COUT',-28],[685,210,'DOUT',-28]].forEach(([x,y,t,dx])=>{
            s.text(x+dx,y,t,{size:10});s.nodeRegistry.register(x,y,null,'pin');
        });
        s.wire([[340,60],[340,130],[380,130]]);s.junction(340,60);
        s.resistor(380,130,'horizontal',{label:'R1',value:'330 Ω'});s.wire([[430,130],[460,130],[500,130]]);
        s.wire([[460,130],[460,170],[410,170],[410,185]]);s.junction(460,130);
        s.capacitor(410,185,'vertical');s.text(390,200,'C1',{anchor:'end',bold:true});s.text(390,220,'0.1 µF',{anchor:'end',size:10});
        s.wire([[410,235],[410,260],[460,260],[460,225],[500,225]]);
        s.wire([[410,260],[150,260],[150,380]]);s.junction(150,380);s.junction(410,260);
        s.wire([[685,170],[740,170]]);s.nodeLabel(740,170,'COUT',{dy:-18});
        s.wire([[685,210],[740,210]]);s.nodeLabel(740,210,'DOUT',{dy:-18});
        s.wire([[685,130],[810,130],[810,240]]);
        s.resistor(810,240,'vertical',{label:'R2',value:'2.2 kΩ'});s.wire([[810,290],[810,380]]);
        s.text(285,416,'Discharge FET',{size:10});s.text(575,416,'Charge FET',{size:10});
        s.finalize();
    
};
S.boostPowerTemplate=function(host){
        const s = AD.Schematic.create(host, {width: 680, height: 350});
        s.voltageSource(65, 170, 'vertical', {label: 'Vin'});
        s.wire([[65, 170], [65, 85], [145, 85]]);
        s.inductor(145, 85, 'horizontal'); s.text(170, 60, 'L1', {bold: true});
        s.wire([[195, 85], [260, 85], [350, 85]]);
        s.nodeLabel(110, 85, 'in', 'top');
        s.junction(260, 85); s.nodeLabel(260, 85, 'sw', 'top');
        s.nmos(240, 190, {label: 'Q1', showType: true});
        const q = AD.Schematic.nmosTerminals(240, 190);
        s.wire([[260, 85], [q.drain.x, q.drain.y]]);
        s.wire([[q.source.x, q.source.y], [260, 290]]);
        s.diode(350, 85, 'horizontal'); s.text(375, 60, 'D1', {bold: true});
        s.wire([[400, 85], [450, 85], [550, 85], [610, 85]]);
        s.nodeLabel(610, 85, 'out / Vout', 'top');
        s.junction(450, 85); s.junction(550, 85);
        s.wire([[450, 85], [450, 170]]);
        s.capacitor(450, 170, 'vertical', {label: 'Cout'});
        s.wire([[450, 220], [450, 290]]);
        s.wire([[550, 85], [550, 170]]);
        s.resistor(550, 170, 'vertical', {label: 'Rload'});
        s.wire([[550, 220], [550, 290]]);
        s.wire([[65, 220], [65, 290], [550, 290]]);
        [160, 260, 450, 550].forEach(x => s.junction(x, 290));
        s.ground(260, 290);
        s.voltageSource(160, 220, 'vertical', {label: 'Vpwm'});
        s.wire([[160, 220], [160, 190], [q.gate.x, q.gate.y]]);
        s.nodeLabel(160, 190, 'pwm', 'top');
        s.wire([[160, 270], [160, 290]]);
        s.finalize();
    
};

// Power-stage teaching templates: device selection, gate drivers and control are
// specified by the linked application notes rather than invented in the picture.
S.halfBridgeTemplate=function(host,options={}){
 const s=make(host,780,440);
 s.nodeLabel(100,60,'Vhigh');s.wire([[100,60],[320,60],[320,95]]);
 s.nmos(300,125,{label:'QH'});s.nmos(300,325,{label:'QL'});
 s.wire([[320,155],[320,220],[320,295]]);s.junction(320,220);s.nodeLabel(320,220,'SW',{dx:-20,dy:-18});
 s.wire([[280,125],[195,125]]);s.nodeLabel(195,125,'GH');s.wire([[280,325],[195,325]]);s.nodeLabel(195,325,'GL');
 s.wire([[320,355],[320,395],[660,395]]);s.ground(320,395);
 s.capacitor(100,195,'vertical',{label:'Cin'});s.wire([[100,60],[100,195]]);s.wire([[100,245],[100,395],[320,395]]);
 s.wire([[320,220],[420,220]]);s.inductor(420,220,'horizontal',{label:'L1'});s.wire([[470,220],[560,220],[660,220]]);s.nodeLabel(660,220,'Vlow');
 s.capacitor(560,290,'vertical',{label:'Cout'});s.wire([[560,220],[560,290]]);s.wire([[560,340],[560,395]]);s.junction(560,220);s.junction(560,395);
 if(options.battery)s.voltageSource(660,290,'vertical',{label:'Battery'});else s.resistor(660,290,'vertical',{label:'Load'});
 s.wire([[660,220],[660,290]]);s.wire([[660,340],[660,395]]);
 s.finalize();return s;
};
S.fullBridgeTemplate=function(host){
 const s=make(host,800,460);
 s.nodeLabel(90,60,'Vdc');s.wire([[90,60],[240,60],[640,60],[640,105]]);s.wire([[240,60],[240,105]]);s.junction(240,60);
 [[220,135,'Q1','GH1'],[220,345,'Q2','GL1'],[620,135,'Q3','GH2'],[620,345,'Q4','GL2']].forEach(([x,y,q,g])=>{s.nmos(x,y,{label:q});s.wire([[x-20,y],[x-90,y]]);s.nodeLabel(x-90,y,g);});
 [240,640].forEach(x=>{s.wire([[x,165],[x,240],[x,315]]);s.junction(x,240);s.wire([[x,375],[x,420]]);});
 s.wire([[90,420],[640,420]]);s.ground(240,420);s.capacitor(90,210,'vertical',{label:'Cdc'});s.wire([[90,60],[90,210]]);s.wire([[90,260],[90,420]]);
 s.wire([[240,240],[330,240]]);s.capacitor(330,240,'horizontal',{label:'Cseries'});s.wire([[380,240],[455,240]]);s.inductor(455,240,'horizontal',{label:'Ltx'});s.wire([[505,240],[640,240]]);
 s.nodeLabel(240,240,'SW1',{dx:-30,dy:-17});s.nodeLabel(640,240,'SW2',{dx:30,dy:-17});s.finalize();return s;
};
S.rtdFourWireTemplate=function(host){
 const s=make(host,800,410);
 block(s,65,55,180,300,'ADC / IDAC',[[245,90,'Force +',-40,0],[245,150,'AIN+',-28,0],[245,280,'AIN−',-28,0],[245,340,'Force −',-40,0]]);
 s.resistor(620,190,'vertical',{label:'RTD'});s.wire([[620,190],[620,110]]);s.wire([[620,240],[620,325]]);
 s.wire([[245,90],[350,90]]);s.resistor(350,90,'horizontal',{label:'Rlead1'});s.wire([[400,90],[620,90],[620,110]]);
 s.wire([[245,150],[420,150]]);s.resistor(420,150,'horizontal',{label:'Rlead2'});s.wire([[470,150],[560,150],[560,170],[620,170]]);s.junction(620,170);
 s.wire([[245,280],[420,280]]);s.resistor(420,280,'horizontal',{label:'Rlead3'});s.wire([[470,280],[560,280],[560,260],[620,260]]);s.junction(620,260);
 s.wire([[245,340],[350,340]]);s.resistor(350,340,'horizontal',{label:'Rlead4'});s.wire([[400,340],[620,340],[620,325]]);
 s.nodeLabel(620,170,'Sense +',{dx:60,dy:0});s.nodeLabel(620,260,'Sense −',{dx:60,dy:0});s.finalize();return s;
};
S.mosCapTemplate=function(host){
 const s=make(host,740,430);
 s.nmos(360,220,{label:'M1'});s.wire([[340,220],[170,220],[80,220]]);s.nodeLabel(80,220,'G');
 s.wire([[380,190],[380,90],[600,90]]);s.nodeLabel(600,90,'D');s.wire([[380,250],[380,355],[600,355]]);s.nodeLabel(600,355,'S');
 s.wire([[170,220],[170,90],[230,90]]);s.capacitor(230,90,'horizontal',{label:'Cgd'});s.wire([[280,90],[380,90]]);
 s.wire([[170,220],[170,270]]);s.capacitor(170,270,'vertical',{label:'Cgs'});s.wire([[170,320],[170,355],[380,355]]);
 s.capacitor(555,195,'vertical',{label:'Cds'});s.wire([[555,90],[555,195]]);s.wire([[555,245],[555,355]]);
 [[170,220],[380,90],[380,355],[555,90],[555,355]].forEach(p=>s.junction(...p));s.finalize();return s;
};
S.rs485TerminationTemplate=function(host,ac=false){
 const s=make(host,690,360);
 s.wire([[70,80],[580,80]]);s.wire([[70,300],[580,300]]);s.nodeLabel(70,80,'A');s.nodeLabel(70,300,'B');
 s.resistor(350,125,'vertical',{label:'RT',value:'Z0'});s.wire([[350,80],[350,125]]);
 if(ac){s.capacitor(350,220,'vertical',{label:'CT'});s.wire([[350,175],[350,220]]);s.wire([[350,270],[350,300]]);}else s.wire([[350,175],[350,300]]);
 s.junction(350,80);s.junction(350,300);s.nodeLabel(580,80,'Bus end',{dy:-16});s.nodeLabel(580,300,'Bus end',{dy:22});s.finalize();return s;
};
S.rs485BiasTemplate=function(host){
 const s=make(host,690,420);
 s.vcc(245,40,{label:'Vcc'});s.resistor(245,40,'vertical',{label:'Rpull-up'});s.wire([[245,90],[245,135]]);
 s.wire([[70,135],[570,135]]);s.wire([[70,270],[570,270]]);s.nodeLabel(70,135,'A');s.nodeLabel(70,270,'B');
 s.resistor(400,170,'vertical',{label:'RT'});s.wire([[400,135],[400,170]]);s.wire([[400,220],[400,270]]);
 s.wire([[245,270],[245,305]]);s.resistor(245,305,'vertical',{label:'Rpull-down'});s.ground(245,355);
 [[245,135],[245,270],[400,135],[400,270]].forEach(p=>s.junction(...p));s.nodeLabel(570,135,'A / +');s.nodeLabel(570,270,'B / −');s.finalize();return s;
};
S.referenceTemplate=function(host){
 const s=make(host,740,350);
 block(s,270,80,180,135,'REF5025',[[270,120,'VIN',24,-16],[450,120,'VOUT',-32,-16],[360,215,'GND',0,-12]]);
 s.wire([[70,120],[170,120],[270,120]]);s.nodeLabel(70,120,'Vsupply');s.wire([[450,120],[550,120],[680,120]]);s.nodeLabel(680,120,'2.5 V');
 s.capacitor(170,195,'vertical',{label:'Cin'});s.wire([[170,120],[170,195]]);s.ground(170,245);s.junction(170,120);
 s.capacitor(550,195,'vertical',{label:'Cout'});s.wire([[550,120],[550,195]]);s.ground(550,245);s.junction(550,120);s.wire([[360,215],[360,275]]);s.ground(360,275);
 s.finalize();return s;
};
S.vbeMultiplierTemplate=function(host,r1='R1',r2='R2'){
 const s=make(host,650,380);
 s.npn(380,190,{label:'Qbias'});s.wire([[400,160],[400,60],[250,60],[250,95]]);s.nodeLabel(400,60,'Vbias +');
 s.resistor(250,95,'vertical',{label:'R1',value:r1});s.wire([[250,145],[250,190],[365,190]]);s.junction(250,190);
 s.wire([[250,190],[250,235]]);s.resistor(250,235,'vertical',{label:'R2',value:r2});s.wire([[250,285],[250,325],[400,325],[400,220]]);s.nodeLabel(400,325,'Vbias −',{dy:22});
 s.finalize();return s;
};
S.lnaDegenTemplate=function(host,Lg,Ls){
 const s=make(host,770,440);
 s.nmos(440,230,{label:'M1'});s.inductor(460,95,'vertical',{label:'Ld'});s.vcc(460,95,{label:'VDD'});s.wire([[460,145],[460,175],[460,200]]);
 s.wire([[460,175],[575,175]]);s.capacitor(575,175,'horizontal',{label:'Cout'});s.wire([[625,175],[705,175]]);s.nodeLabel(705,175,'RF out');s.junction(460,175);
 s.inductor(460,315,'vertical',{label:'Ls',value:Ls});s.wire([[460,260],[460,315]]);s.ground(460,365);
 s.nodeLabel(60,230,'RF in');s.wire([[60,230],[125,230]]);s.capacitor(125,230,'horizontal',{label:'Cblock'});s.wire([[175,230],[245,230]]);s.inductor(245,230,'horizontal',{label:'Lg',value:Lg});s.wire([[295,230],[370,230],[420,230]]);
 s.resistor(370,90,'vertical',{label:'Rbias'});s.vcc(370,90,{label:'Vbias'});s.wire([[370,140],[370,230]]);s.junction(370,230);s.finalize();return s;
};
S.lcLadderTemplate=function(host,components,Z0){
 const w=Math.max(760,390+components.length*95),s=make(host,w,340),end=w-80;
 s.voltageSource(55,190,'vertical',{label:'Vs'});s.ground(55,240);s.wire([[55,190],[55,105],[115,105]]);s.resistor(115,105,'horizontal',{label:'Rs',value:Z0+' Ω'});s.wire([[165,105],[220,105]]);
 let x=220;
 components.forEach((c,i)=>{if(c.type==='C'){s.wire([[x,105],[x,190]]);s.capacitor(x,190,'vertical',{label:'C'+(i/2+1),value:(c.value*1e12).toFixed(2)+' pF'});s.ground(x,240);s.junction(x,105);if(i<components.length-1)s.wire([[x,105],[x+95,105]]);}else{s.inductor(x,105,'horizontal',{label:'L'+((i+1)/2),value:(c.value*1e9).toFixed(2)+' nH'});if(i<components.length-1)s.wire([[x+50,105],[x+95,105]]);}x+=95;});
 s.wire([[x-95+(components.at(-1).type==='L'?50:0),105],[end,105],[end,190]]);s.resistor(end,190,'vertical',{label:'RL',value:Z0+' Ω'});s.ground(end,240);s.nodeLabel(end,105,'Vout');s.finalize();return s;
};
S.bridgeTemplate=function(host,values=['R1','R2','R3','R4']){
 const s=make(host,730,430);
 s.vcc(365,50,{label:'Vexc'});s.wire([[365,50],[365,85],[220,85],[220,120]]);s.wire([[365,85],[510,85],[510,120]]);s.junction(365,85);
 // Same arm numbering and output sign as the bridge equations in M18L7.
 [[220,120,0],[510,120,1],[220,270,2],[510,270,3]].forEach(([x,y,i])=>s.resistor(x,y,'vertical',{label:'R'+(i+1),value:values[i]}));
 [220,510].forEach(x=>{s.wire([[x,170],[x,220],[x,270]]);s.junction(x,220);s.wire([[x,320],[x,365]]);});s.wire([[220,365],[510,365]]);s.ground(365,365);
 s.wire([[220,220],[110,220]]);s.nodeLabel(110,220,'V+');s.wire([[510,220],[620,220]]);s.nodeLabel(620,220,'V−');s.finalize();return s;
};
S.logRatioCoreTemplate=function(host){
 const s=make(host,760,380);
 [230,530].forEach((x,i)=>{s.npn(x,215,{label:'Q'+(i+1)});s.wire([[x+20,185],[x+20,95]]);s.nodeLabel(x+20,95,i?'Iref in':'Iin');s.currentArrow(x+20,115,x+20,160);s.wire([[x-15,215],[x-65,215],[x-65,170],[x+20,170]]);s.junction(x+20,170);s.wire([[x+20,245],[x+20,300]]);s.ground(x+20,300);s.nodeLabel(x-65,170,i?'VBE2':'VBE1',{dy:-20});});
 s.finalize();return s;
};


// SLVA662 Fig. 7: Zi = R1 || (R3 + 1/sC2), Zf = (R2 + 1/sC1) || 1/sC3.
S.typeThreeTemplate=function(host){
 const s=make(host,840,460);
 s.opamp(480,290,{label:'EA'});s.wire([[70,275],[140,275]]);s.nodeLabel(70,275,'Vo');
 s.resistor(140,275,'horizontal',{label:'R1'});s.wire([[190,275],[350,275],[465,275]]);
 s.wire([[105,275],[105,175],[140,175]]);s.junction(105,275);s.resistor(140,175,'horizontal',{label:'R3'});s.wire([[190,175],[245,175]]);s.capacitor(245,175,'horizontal',{label:'C2'});s.wire([[295,175],[350,175],[350,275]]);s.junction(350,275);
 s.wire([[400,275],[400,120],[460,120]]);s.junction(400,275);s.capacitor(460,120,'horizontal',{label:'C1'});s.wire([[510,120],[570,120]]);s.resistor(570,120,'horizontal',{label:'R2'});s.wire([[620,120],[700,120],[700,290]]);
 s.wire([[400,120],[400,50],[545,50]]);s.junction(400,120);s.capacitor(545,50,'horizontal',{label:'C3'});s.wire([[595,50],[700,50],[700,120]]);s.junction(700,120);
 s.wire([[545,290],[700,290],[770,290]]);s.junction(700,290);s.nodeLabel(770,290,'Ve');
 s.wire([[350,275],[350,350]]);s.resistor(350,350,'vertical',{label:'R4'});s.ground(350,400);
 s.wire([[465,305],[435,305],[435,385]]);s.nodeLabel(435,385,'Vref',{dy:22});s.finalize();return s;
};
S.threePhaseTemplate=function(host){
 const s=make(host,960,630);
 s.wire([[90,60],[780,60]]);s.nodeLabel(90,60,'VDC');s.capacitor(90,250,'vertical',{label:'Cdc'});s.wire([[90,60],[90,250]]);s.wire([[90,300],[90,450]]);s.ground(90,450);
 [220,500,780].forEach((x,i)=>{const p=['U','V','W'][i];s.nmos(x-20,140,{label:'QH'+p});s.nmos(x-20,320,{label:'QL'+p});s.wire([[x,60],[x,110]]);if(i<2)s.junction(x,60);s.wire([[x,170],[x,220],[x,290]]);s.junction(x,220);
 [140,320].forEach((y,k)=>{s.wire([[x-40,y],[x-100,y]]);s.nodeLabel(x-100,y,(k?'GL':'GH')+p);});
 s.wire([[x,350],[x,375]]);s.resistor(x,375,'vertical',{label:'Rs'+p});s.wire([[x,425],[x,450]]);s.ground(x,450);s.wire([[x,220],[x+80,220],[x+80,510]]);
 });
 block(s,140,510,740,90,'Three-phase motor',[[300,510,'U',0,20],[580,510,'V',0,20],[860,510,'W',0,20]]);s.finalize();return s;
};
S.hybridPiTemplate=function(host){
 const s=make(host,740,340);
 s.wire([[70,90],[180,90],[180,150]]);s.nodeLabel(70,90,'B');s.resistor(180,150,'vertical',{label:'rπ'});s.wire([[180,200],[180,270],[650,270]]);s.nodeLabel(650,270,'E',{dy:22});
 s.wire([[400,90],[650,90]]);s.nodeLabel(650,90,'C');s.wire([[400,90],[400,150]]);s.wire([[400,200],[400,270]]);s.junction(400,270);
 const diamond=document.createElementNS('http://www.w3.org/2000/svg','polygon');diamond.setAttribute('points','400,150 420,175 400,200 380,175');diamond.setAttribute('fill','none');diamond.setAttribute('stroke','#6ee7ff');diamond.setAttribute('stroke-width','1.5');s.componentGroup.appendChild(diamond);[[400,150],[400,200]].forEach(p=>s.nodeRegistry.register(...p,null,'pin'));s.currentArrow(400,161,400,189);s.text(440,179,'gm·vπ',{anchor:'start',size:12});
 s.wire([[580,90],[580,150]]);s.junction(580,90);s.resistor(580,150,'vertical',{label:'ro'});s.wire([[580,200],[580,270]]);s.junction(580,270);s.text(130,144,'+',{size:12});s.text(130,180,'vπ',{size:12});s.text(130,217,'−',{size:12});s.finalize();return s;
};
S.emiInputTemplate=function(host){
 const s=make(host,830,470);
 s.nodeLabel(60,90,'L in');s.nodeLabel(60,265,'N in');s.wire([[60,90],[160,90],[300,90]]);s.wire([[60,265],[160,265],[300,265]]);
 s.inductor(300,90,'horizontal',{label:'Lcm-1'});s.inductor(300,265,'horizontal',{label:'Lcm-2'});s.wire([[350,90],[760,90]]);s.wire([[350,265],[760,265]]);s.nodeLabel(760,90,'L out');s.nodeLabel(760,265,'N out');
 s.text(325,173,'Coupled',{size:12});s.text(325,195,'windings',{size:12});s.text(285,78,'•',{size:15});s.text(285,253,'•',{size:15});
 s.capacitor(160,160,'vertical',{label:'CX',value:'X rated'});s.wire([[160,90],[160,160]]);s.wire([[160,210],[160,265]]);s.junction(160,90);s.junction(160,265);
 // Two separate Y branches; PE is a third conductor, never a connection inside a capacitor.
 s.wire([[500,90],[500,125]]);s.capacitor(500,125,'vertical',{label:'CY1',value:'Y rated'});s.wire([[500,175],[500,205],[590,205],[590,405]]);s.junction(500,90);
 s.wire([[700,265],[700,320]]);s.capacitor(700,320,'vertical',{label:'CY2',value:'Y rated'});s.wire([[700,370],[700,405],[590,405],[80,405]]);s.nodeLabel(80,405,'PE');s.junction(700,265);s.junction(590,405);s.finalize();return s;
};
S.bridgeRectifierTemplate=function(host){
 const s=make(host,800,450);
 [250,450].forEach((x,i)=>{s.diode(x,120,'vertical',{label:'D'+(i+1),flip:true});s.diode(x,280,'vertical',{label:'D'+(i+3),flip:true});s.wire([[x,80],[x,120]]);s.wire([[x,170],[x,220],[x,280]]);s.wire([[x,330],[x,360]]);s.junction(x,220);});
 s.wire([[250,80],[700,80]]);s.wire([[250,360],[700,360]]);s.junction(450,80);s.junction(450,360);
 s.acSource(325,220,'horizontal');s.text(350,172,'AC input',{size:12});s.wire([[250,220],[325,220]]);s.wire([[375,220],[450,220]]);
 s.capacitor(590,195,'vertical',{label:'Cbulk'});s.resistor(700,195,'vertical',{label:'Load'});[590,700].forEach(x=>{s.wire([[x,80],[x,195]]);s.wire([[x,245],[x,360]]);});s.junction(590,80);s.junction(590,360);s.nodeLabel(700,80,'DC +');s.nodeLabel(700,360,'DC −',{dy:22});s.finalize();return s;
};

S.fdaAdcTemplate=function(host){
 const s=make(host,1050,510);
 block(s,420,160,190,180,'FDA',[[420,190,'IN+',30,-15],[420,310,'IN−',30,23],[610,190,'OUT−',-32,-15],[610,310,'OUT+',-32,23],[515,340,'VOCM',0,-15]]);
 s.nodeLabel(65,190,'Vin');s.wire([[65,190],[150,190]]);s.resistor(150,190,'horizontal',{label:'Rg1'});s.wire([[200,190],[300,190],[420,190]]);
 s.resistor(150,310,'horizontal',{label:'Rg2'});s.wire([[150,310],[80,310],[80,400]]);s.ground(80,400);s.wire([[200,310],[300,310],[420,310]]);
 [[190,75,'Rf1'],[310,425,'Rf2']].forEach(([y,fy,label])=>{s.wire([[300,y],[300,fy],[430,fy]]);s.resistor(430,fy,'horizontal',{label});s.wire([[480,fy],[660,fy],[660,y]]);s.junction(300,y);s.wire([[610,y],[660,y],[715,y]]);s.resistor(715,y,'horizontal',{label:y===190?'Rs1':'Rs2'});s.wire([[765,y],[845,y],[910,y]]);s.junction(660,y);s.junction(845,y);});
 s.capacitor(845,225,'vertical',{label:'Cdiff'});s.wire([[845,190],[845,225]]);s.wire([[845,275],[845,310]]);
 block(s,910,160,105,180,'ADC',[[910,190,'AIN−',35,22],[910,310,'AIN+',35,-15]]);
 s.wire([[515,340],[515,465]]);s.nodeLabel(515,465,'Vcm',{dy:22});s.finalize();return s;
};
S.focFlowTemplate=function(host){
 const s=make(host,1020,530);
 block(s,90,100,210,110,'Current PI d, q',[[90,140,'id*, iq*',35,-16],[195,210,'id, iq',0,-15],[300,155,'vd, vq',-35,-22]]);
 block(s,390,110,170,90,'Inverse Park',[[390,155,'',0,0],[475,200,'θe',0,-15],[560,155,'',0,0]]);
 block(s,680,110,160,90,'SVPWM',[[680,155,'',0,0],[840,155,'',0,0]]);
 s.nodeLabel(30,140,'References',{dy:-25});s.wire([[30,140],[90,140]]);s.wire([[300,155],[390,155]],{arrow:'end'});s.wire([[560,155],[680,155]],{arrow:'end'});s.text(620,133,'vα, vβ',{size:12});s.wire([[840,155],[950,155]],{arrow:'end'});s.nodeLabel(950,155,'To inverter',{dy:25});
 block(s,650,325,170,90,'Clarke + Park',[[820,370,'',0,0],[650,370,'',0,0],[735,415,'θe',0,-15]]);
 s.wire([[950,370],[820,370]],{arrow:'end'});s.nodeLabel(950,370,'ia, ib, ic',{dy:-22});s.wire([[650,370],[195,370],[195,210]],{arrow:'end'});s.text(315,350,'Measured id, iq (−)',{size:12});
 s.nodeLabel(475,475,'Electrical rotor angle θe',{dy:25});s.wire([[475,475],[475,200]],{arrow:'end'});s.wire([[475,455],[735,455],[735,415]],{arrow:'end'});s.junction(475,455);s.finalize();return s;
};
S.batteryDisconnectTemplate=function(host){
 const s=make(host,870,360);
 s.voltageSource(90,160,'vertical',{label:'Pack'});s.wire([[90,160],[90,60],[810,60]]);s.nodeLabel(810,60,'P+');
 s.wire([[90,210],[90,290],[300,290],[300,270]]);s.nodeLabel(90,290,'B−',{dy:25});s.nmos(280,240,{label:'Qdis'});s.nmos(560,240,{label:'Qchg'});s.wire([[300,210],[580,210]]);s.wire([[580,270],[580,290],[810,290]]);s.nodeLabel(810,290,'P−',{dy:25});
 s.wire([[260,240],[190,240]]);s.nodeLabel(190,240,'DSG');s.wire([[540,240],[470,240]]);s.nodeLabel(470,240,'CHG');
 [360,640].forEach((x,i)=>{const qx=i?580:300;s.diode(x,215,'vertical',{flip:true});s.wire([[qx,210],[x,210],[x,215]]);s.wire([[x,265],[x,290],[qx,290]]);s.junction(qx,290);});s.finalize();return s;
};
S.lisnSetupTemplate=function(host){
 const s=make(host,940,430);
 block(s,50,80,140,170,'AC supply',[[190,120,'L',-15,-12],[190,200,'N',-15,-12]]);
 block(s,320,80,180,170,'LISN',[[320,120,'L',15,-12],[320,200,'N',15,-12],[500,120,'L',-15,-12],[500,200,'N',-15,-12],[410,250,'RF',0,-15]]);
 block(s,710,80,140,170,'EUT',[[710,120,'L',15,-12],[710,200,'N',15,-12]]);
 [120,200].forEach(y=>{s.wire([[190,y],[320,y]]);s.wire([[500,y],[710,y]]);});
 block(s,560,315,250,80,'EMI receiver',[[560,355,'RF',20,-15]]);s.wire([[410,250],[410,355],[560,355]]);s.text(450,335,'50 Ω coax',{size:12});s.finalize();return s;
};
S.bootstrapTemplate=function(host){
    const s=make(host,790,440);
    s.voltageSource(80,200,'vertical');s.wire([[80,200],[80,80],[120,80]]);s.nodeLabel(80,80,'VDRV',{dy:-18});
    s.resistor(120,80,'horizontal',{label:'Rboot'});s.wire([[170,80],[200,80]]);s.diode(200,80,'horizontal');s.text(225,55,'Dboot',{bold:true});
    s.wire([[250,80],[300,80],[300,150],[360,150]]);
    s.wire([[300,150],[300,200]]);s.capacitor(300,200,'vertical');s.text(278,226,'Cboot',{anchor:'end',size:11});s.junction(300,150);
    s.wire([[300,250],[300,280],[360,280]]);s.nodeLabel(300,280,'VS / switch node',{dx:-15,dy:20,anchor:'end'});
    s.capacitor(160,200,'vertical',{label:'Cdrv'});s.wire([[80,160],[160,160],[160,200]]);s.junction(80,160);
    s.wire([[80,250],[80,335],[160,335],[160,250]]);s.ground(80,335);
    s.rect(360,130,180,210,{fill:'none',stroke:'#6ee7ff'});
    s.text(450,235,'Half-bridge',{size:12,bold:true});s.text(450,255,'gate driver',{size:12});
    [[360,150,'VB',18],[360,280,'VS',18],[540,180,'HO',-18],[540,280,'LO',-18]].forEach(([x,y,t,dx])=>{s.text(x+dx,y,t,{size:10});s.nodeRegistry.register(x,y,null,'pin');});
    s.text(400,322,'VCC',{size:10});s.text(480,322,'COM',{size:10});
    s.wire([[400,340],[400,385]]);s.nodeLabel(400,385,'VDRV',{dy:20});
    s.wire([[480,340],[480,385]]);s.ground(480,385);
    s.wire([[540,180],[670,180]]);s.nodeLabel(670,180,'To high-side gate',{dy:-18});
    s.wire([[540,280],[670,280]]);s.nodeLabel(670,280,'To low-side gate',{dy:-18});
    [[400,340],[480,340]].forEach(p=>s.nodeRegistry.register(p[0],p[1],null,'pin'));
    s.finalize();return s;
};

AD.circuitPlot=function(canvas,{xMin,xMax,yMin,yMax,xLabel='',yLabel='',log=false,curves=[]}){
 const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,left=85,right=W-35,top=W<760?Math.max(55,curves.length*20+10):55,bottom=H-(W<540?76:65),pw=right-left,ph=bottom-top;
 c.clearRect(0,0,W,H);c.font='15px system-ui';c.lineWidth=1;
 const xx=x=>left+pw*(log?Math.log(x/xMin)/Math.log(xMax/xMin):(x-xMin)/(xMax-xMin));
 const yy=y=>bottom-ph*(y-yMin)/(yMax-yMin);
 const num=v=>Math.abs(v)>=1e4||Math.abs(v)>0&&Math.abs(v)<.01?v.toExponential(1):Number(v.toPrecision(3)).toString();
 for(let i=0;i<=5;i++){const y=yMin+(yMax-yMin)*i/5;c.strokeStyle='#283645';c.beginPath();c.moveTo(left,yy(y));c.lineTo(right,yy(y));c.stroke();c.fillStyle='#a8b9c9';c.textAlign='right';c.fillText(num(y),left-12,yy(y)+5);const x=log?xMin*(xMax/xMin)**(i/5):xMin+(xMax-xMin)*i/5;c.beginPath();c.moveTo(xx(x),top);c.lineTo(xx(x),bottom);c.stroke();c.textAlign='center';c.fillText(num(x),xx(x),bottom+20+(W<540 && i%2?17:0));}
 c.fillStyle='#dce8f1';c.textAlign='center';c.fillText(xLabel,W/2,H-12);c.save();c.translate(20,(top+bottom)/2);c.rotate(-Math.PI/2);c.fillText(yLabel,0,0);c.restore();
 curves.forEach((curve,k)=>{const color=curve.color||['#6ee7ff','#34d399','#f8cf70'][k%3];c.strokeStyle=color;c.lineWidth=2.2;c.save();c.beginPath();c.rect(left,top,pw,ph);c.clip();c.beginPath();let pen=false;for(let i=0;i<=500;i++){const x=log?xMin*(xMax/xMin)**(i/500):xMin+(xMax-xMin)*i/500,y=curve.fn(x);if(!Number.isFinite(y)){pen=false;continue;}if(pen)c.lineTo(xx(x),yy(y));else{c.moveTo(xx(x),yy(y));pen=true;}}c.stroke();c.restore();c.fillStyle=color;c.textAlign='left';c.fillText(curve.label||'',W<760?12:left+k*(pw/curves.length),W<760?18+k*20:25);});
};
if(typeof window!=='undefined' && window.FigureQuality?.responsivePlot){
 AD.circuitPlot=window.FigureQuality.responsivePlot(AD.circuitPlot);
}
})();

// Example land pattern, top view. Gates on top copper, return on a second
// layer. Both bars on each resistor are pads, with a body between them.
AD.parallelBoard = function (balanced) {
    const {svg,rect,circle,poly,line,text,INK:c} = GridArt;
    const block=(x,y,w,h,fill,r=3)=>rect(x,y,w,h,{r,fill});
    const route=(points,color,width=4,dash)=>poly(points,{color,width,dash});
    const via=(x,y)=>circle(x,y,5,{color:c.wire,fill:c.bg,width:2});
    const drive = balanced ? 102 : 37;
    const ret = drive+32;
    return svg(320,248,balanced?'Matched branches with local resistors and separate driver return':'Offset driver with a long shared source path',
        block(4,4,312,240,'#0b3036',12),block(246,19,57,207,'#854428'),
        text(275,126,'D',{bold:true}),
        block(16,drive-15,66,64,c.bg),text(49,drive+5,'OUT',{color:c.warn}),
        text(49,ret+5,'RET',{color:c.wire}),
        route([[82,drive],[110,drive]],c.warn),
        route([[82,ret],[balanced?139:144,ret]],c.wire,3,'5 4'),
        [37,167].map((y,i)=>[
            route([[110,drive],[110,y],[164,y]],c.warn),
            block(156,y-6,35,12,c.steel),block(162,y-8,22,16,c.bg),
            text(173,y-13,'Rg'+(i+1),{color:c.warn}),
            route([[190,y],[222,y]],c.warn),
            block(204,y-5,22,10,c.warn),
            block(202,y+16,28,32,'#169b9c'),
            [19,30,41].map(d=>block(210,y+d,15,7,c.steel)),
            block(221,y-11,61,64,'#101a24',5),
            text(250,y+14,'Q'+(i+1),{bold:true}),text(233,y+1,'G',{color:c.warn}),
            text(233,y+39,'S',{color:c.wire}),
            route([[balanced?139:144,ret],[balanced?139:144,y+32],[202,y+32]],c.wire,3,'5 4'),
            via(205,y+32)
        ]),
        balanced ? [via(139,ret),circle(110,drive,4,{fill:c.warn})] :
            [route([[144,69],[144,199]],'#1c9da7',9),via(144,69),via(144,199)],
        // Redraw the top layer continuously above the return crossings.
        route([[110,ret-8],[110,ret+8]],'#0b3036',8),
        route([[110,ret-8],[110,ret+8]],c.warn),
        route([[129,167],[151,167]],'#0b3036',10),
        route([[127,167],[155,167]],c.warn),
        text(160,237,balanced?'Centre feed · matched returns':'Offset feed · shared return',{bold:true}));
};

AD.parallelPair = function () {
    return ComponentModels.diagram({
        width:320,height:341,title:'Low-side NMOS pair with separate gate resistors and a series load',
        parts:[
            {key:'vcc',x:264,y:20,label:'V+',labelPos:'left'},
            {key:'resistor',x:264,y:64,rotate:90,label:'Rload',labelPos:'left'},
            {key:'nmos',x:168,y:142,label:'Q1',labelPos:'right'},
            {key:'nmos',x:168,y:268,label:'Q2',labelPos:'right'},
            {key:'port',x:21,y:204,rotate:180,label:'Drive',labelPos:'top'},
            {key:'resistor',x:98,y:142,label:'Rg1',labelPos:'top'},
            {key:'resistor',x:98,y:268,label:'Rg2',labelPos:'top'},
            {key:'ground',x:183,y:199},{key:'ground',x:183,y:322}
        ],
        wires:[
            [[264,30],[264,39]],[[264,89],[264,233],[183,233]],
            [[183,107],[264,107]],[[183,177],[183,189]],[[183,303],[183,312]],
            [[36,204],[54,204]],[[73,142],[54,142],[54,268],[73,268]],
            [[123,142],[143,142]],[[123,268],[143,268]]
        ],
        dots:[[54,204],[264,107]]
    });
};

// Output experiments shared by lessons that use the same transfer law.
// Each is a separate, explicitly labelled example with its own component values.
(function(root) {
    'use strict';
    const pages=new Map();
    const examples={};
    const sine=t=>Math.sin(4*Math.PI*t);
    const step=t=>t>=0.1?1:0;
    const pulse=(t,d=0.5)=>((t*2)%1<d?1:0);
    const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
    function register(key, routes, model, name, prompt, scope, inputs, units, evaluate) {
        for(const page of routes.split(' ')){
            if(pages.has(page))throw Error('Duplicate circuit experiment '+page);
            pages.set(page,key);
        }
        examples[key]={model,name,prompt,scope,inputs,units,evaluate};
    }

    const frequency=['Frequency (kHz)',1,20,1,4], corner=['Corner (kHz)',1,30,1,8];
    const amp=['Peak input (V)',0.1,2,0.1,0.5];
    const resistor=['Resistance (kΩ)',1,10,1,3],cap=['Capacitance (nF)',1,10,1,4];
    const voltage=['In','V','Out','V'];
    const op=['Rf / Rin',1,10,1,4];
    const power=['Duty (%)',10,90,5,40];
    const gm=['Transconductance (mS)',1,30,1,10], load=['Load (kΩ)',1,5,0.5,2];
    const timed=(fn,time='0 to 2 ms')=>({fn,time});
    function sinusoid(gain,a,limit){
        return timed(t=>[a*sine(t),bound(gain*a*sine(t),-limit,limit)]);
    }
    register('gain',"2-2 3-1 3-2 3-11 5-33 11-10 12-2 12-15 16-1 16-2 16-3 18-6 18-9 23-4 23-6 23-8 25-8 25-15 26-6 26-9 28-1 28-4 28-7 7-3 11-1 8-3",'gain','Gain and headroom','Raise the input until one of the peaks flattens.',
        'Ideal noninverting gain is 1 + Rf/Rg. A hard limit at ±5 V represents the available swing. Real limits depend on load, supply and frequency.',
        [['Gain (V/V)',1.5,10,0.5,3],amp],voltage,(a,b)=>sinusoid(a,b,5));
    register('invert',"8-10 17-12 18-4 25-1 28-3",'invert','Inverting gain','Track the polarity of the first peak as you change the resistor ratio.',
        'The output is −Rf/Rin times the input with an illustrative ±5 V swing limit. Assume negligible input current and adequate bandwidth.',
        [op,amp],voltage,(a,b)=>sinusoid(-a,b,5));
    register('tia',"2-1 17-7",'tia','Current to voltage','Increase Rf while keeping the current fixed. Which way does the output move?',
        'Positive current enters the summing node. Vo = −I × Rf for an ideal amplifier with a virtual ground. Detector capacitance and swing limits are omitted.',
        [['Rf (kΩ)',1,50,1,10],['Peak current (µA)',1,60,1,20]],['Current','µA','Output','mV'],(a,b)=>sinusoid(-a,b,1e6));
    register('diode',"4-1 4-2",'diode','Half-wave conduction','Lower the input peak toward the assumed forward drop.',
        'Constant-drop illustration into a resistive load. The actual forward voltage depends on temperature and current.',
        [['Peak input (V)',1,5,0.1,2],['Forward drop (V)',0.1,0.9,0.1,0.6]],voltage,(a,b)=>timed(t=>[a*sine(t),Math.max(0,a*sine(t)-b)]));
    register('peak',"2-5 8-7",'peak','Peak storage','Watch the capacitor after the first crest.',
        'An ideal voltage source charges an initially empty capacitor through a fixed diode drop. Neglect source resistance and leakage. A precision detector tries to reduce that drop.',
        [['Peak input (V)',1,5,0.1,2],['Effective drop (V)',0,0.9,0.05,0.5]],voltage,(a,b)=>timed(t=>[a*sine(t),Math.max(0,a*sine(Math.min(t,0.125))-b)]));
    register('hold',"2-8 8-5 8-6 17-3 17-11",'hold','Acquisition and hold','Reduce the sampling rate. Watch the time between updates grow.',
        'Ideal instantaneous acquisition of a 1 kHz sine, followed by a constant hold. Switch resistance, charge injection and leakage are omitted.',
        [['Rate (kS/s)',3,20,1,8],amp],['In','V','Held','V'],(a,b)=>timed(t=>[b*sine(t),b*sine(Math.floor(t*2*a)/(2*a))]));
    register('compare',"2-4 9-5 9-14 19-1 19-6 23-3",'compare','Threshold crossing','Move the reference. Which part of the input is now above it?',
        'A push-pull comparator goes high when In exceeds Ref. This example has one threshold, no hysteresis and zero delay.',
        [['Reference (V)',-0.8,0.8,0.1,0.2],['High level (V)',1.8,5,0.1,3.3]],voltage,(a,b)=>timed(t=>[sine(t),sine(t)>a?b:0]));
    for(const high of [false,true]) register(high?'hp':'lp',high?"5-19":"2-3 2-16 3-3 3-5 5-3 5-15 9-9 10-8 11-5 12-10 13-10 14-7 16-7 16-9 17-9 18-2 18-10 20-4 22-5 25-19",high?'hp':'lp',high?'AC coupling':'One-pole filtering',
        'Set the input frequency equal to the corner. Compare the peaks and the zero crossings.',
        'A 1 V peak sine drives an unloaded RC network in steady state. The corner is 1/(2πRC). The two traces start on the same scale.',
        [frequency,corner],voltage,(a,b)=>{
            const r=a/b,mag=(high?r:1)/Math.hypot(1,r),phase=(high?Math.PI/2:0)-Math.atan(r);
            return timed(t=>[sine(t),mag*Math.sin(4*Math.PI*t+phase)],'0 to '+Number((2/a).toPrecision(3))+' ms');
        });
    register('edge',"6-13 6-14 7-7 7-12 9-8 10-1 10-6 11-11 12-12 19-4 19-7 19-9 20-2 20-3 20-8 20-10 24-11 24-13 25-23",'lp','Edge speed under load','Double the load capacitance and compare the rising edges.',
        'A 3.3 V step drives a lumped RC load. One time constant is R × C and the 10–90% interval is about 2.20 time constants. Distributed lines need a reflection model.',
        [['Driver R (Ω)',10,200,5,50],['Load C (pF)',10,500,10,100]],voltage,
        (a,b)=>timed(t=>[3.3*step(t),3.3*(1-Math.exp(-Math.max(t-0.1,0)*100000/(a*b)))],'0 to 100 ns'));
    register('pull',"7-8 12-4 19-3 19-10 19-11 20-1 20-7 20-11",'pull','Open-drain release','Reduce the pull-up resistance and watch the bus recharge.',
        'The switch opens once and stays open. Rp charges a lumped bus capacitance toward 3.3 V. A stronger pull-up also demands more sink current in the low state.',
        [['Pull-up (kΩ)',1,10,0.5,4.5],['Bus C (pF)',20,400,10,100]],['Released','0 or 1','Bus','V'],
        (a,b)=>timed(t=>[step(t),3.3*(1-Math.exp(-Math.max(t-0.1,0)*4000/(a*b)))],'0 to 4 µs'));
    register('rise',"9-4 13-12 14-8 14-10 18-8 23-1 24-3 25-18 26-3",'lp','Charging toward a threshold','Find when the output first reaches 63% of its final value.',
        'A 1 V step charges an initially empty capacitor through R. This is the unloaded RC timing element. An active current limiter gives a different ramp.',
        [resistor,cap],voltage,(a,b)=>timed(t=>[step(t),1-Math.exp(-Math.max(t-0.1,0)*100/(a*b))],'0 to 100 µs'));
    register('decay',"14-12 23-2",'decay','Rail discharge','Watch how a larger R extends the discharge time.',
        'A 5 V capacitor with the supply removed discharges only through R. The comparison trace shows the initial level.',
        [resistor,cap],['Initial','V','Remaining','V'],(a,b)=>timed(t=>[5,5*Math.exp(-t*100/(a*b))],'0 to 100 µs'));
    for(const fet of [false,true])register(fet?'cs':'ce',fet?"6-1 6-3 6-8 6-23 12-3":"5-1 5-2 5-5 5-6 5-13 5-16 5-24 5-27 5-30 5-38 7-1 12-1 12-11",fet?'cs':'ce',fet?'Common-source gain':'Common-emitter gain',
        'Increase the load resistance. Look for the polarity reversal.',
        'Local model at a valid DC bias point. '+(fet?'The load is Rd. VDD is the supply voltage.':'The load is Rc. VCC is the supply voltage.')+' The small output change is −gm × load × input change. Input is 1 mV peak. Ignore output resistance, capacitance and clipping.',
        [gm,load],['Input change','mV','Output change','mV'],(a,b)=>sinusoid(-a*b,1,1e6));
    for(const [id,ids] of [['cb',"5-8"],['cg',"6-5"]]) register(id,ids,id,'Noninverting transistor stage',
        'Compare the phase here with a collector or drain driven from the base or gate.',
        'Small-signal model with the control terminal at AC ground. A 1 mV emitter or source signal sees a gain near +gm × load. Ignore body effect and output resistance.',
        [gm,load],['Input change','mV','Output change','mV'],(a,b)=>sinusoid(a*b,1,1e6));
    register('bjt',"5-9 5-26",'bjt','Base drive and saturation','Increase Rb until the low level begins to rise.',
        'Illustrative switch model with a 5 V supply, 1 kΩ load, 0.7 V base drop and 0.2 V saturation floor. Actual switching requires device data and stored-charge timing.',
        [['Rb (kΩ)',10,150,5,80],['Forward β',20,100,5,60]],['Drive','V','Collector','V'],
        (a,b)=>timed(t=>[5*pulse(t),Math.max(0.2,5-pulse(t)*4.3*b/a)]));
    register('sw',"6-11 6-12 6-17 6-19 6-24 6-25 7-6 7-11",'cs','Switch voltage drop','Compare the drain low level for two on-resistances.',
        'Use Rd = 1 Ω and a 5 V supply. A high gate command inserts the selected on-resistance. This ideal pulse model omits transitions, inductance and heating.',
        [['On resistance (mΩ)',10,300,10,100],power],['Gate','V','Drain','V'],
        (a,b)=>timed(t=>{const on=pulse(t,b/100);return [5*on,on?5*a/(1000+a):5];}));
    for(const fet of [false,true])register(fet?'mf':'follower',fet?"6-4":"5-7",fet?'mf':'follower','Follower loading',
        'Try a heavier load. See how closely the output follows the input.',
        'At a fixed operating point, gain is approximately gm × RL / (1 + gm × RL). Ignore finite beta, body effect, output resistance and clipping. Only the AC component is plotted.',
        [gm,load],['Input change','mV','Output change','mV'],(a,b)=>sinusoid(a*b/(1+a*b),10,1e6));
    register('sense',"2-9 6-21 7-4 7-9 14-9 15-1 15-6 25-4 25-12 26-5",'sense','Current sense voltage','Double the shunt value. Notice what happens to the voltage burden.',
        'The current source is ideal. The voltage across Rs is I × Rs. A real source must have enough compliance and the resistor dissipates I²R.',
        [['Peak current (mA)',5,100,5,20],['Shunt (Ω)',1,250,1,50]],['Current','mA','Across Rs','mV'],
        (a,b)=>timed(t=>{const i=a*(1+sine(t))/2;return [i,i*b];}));
    register('ring',"2-11 3-4 3-7 3-8 3-10 5-22 9-1 11-7 12-6 12-13 13-7 13-9 14-2 21-1 21-5 25-16 29-8 30-3",'ring','Damping a second-order step','Increase R until the overshoot disappears.',
        'An ideal series RLC isolates the pole pair. L = 100 µH. Critical resistance is 2√(L/C). This is a reference response, not a prediction of a complete control loop.',
        [['Series R (Ω)',2,160,2,20],['C (nF)',50,250,10,100]],voltage,(r,c)=>{
            const w=1/Math.sqrt(1e-4*c*1e-9),a=r/2e-4,b=Math.sqrt(Math.abs(a*a-w*w));
            return timed(t=>{
                const s=Math.max(0,t-0.1)*60e-6;
                const k=b<0.01?1+a*s:a>w?Math.cosh(b*s)+a/b*Math.sinh(b*s):Math.cos(b*s)+a/b*Math.sin(b*s);
                return [step(t),1-Math.exp(-a*s)*k];
            },'0 to 60 µs');
        });
    register('droop',"8-9 10-3 12-14 14-1 17-8 18-5 24-4 24-12 29-9 29-10 29-12",'droop','Charge supplied by a bypass capacitor','Double the load step. How much capacitance would restore the same droop?',
        'The capacitor alone supplies a 10 µs current pulse. The lost voltage is I × time / C. No replenishment, ESR, ESL or regulator action is included.',
        [['Load step (mA)',10,200,10,80],['Effective C (µF)',5,100,5,20]],['Load','mA','Rail change','mV'],
        (a,b)=>timed(t=>[t>=0.25&&t<0.75?a:0,-a*bound((t-0.25)*20,0,10)/b],'0 to 20 µs'));
    register('clip',"19-5",'clip','Upper clamp','Which half of the waveform remains unaffected?',
        'Illustrative 1 kΩ resistor and constant forward drop. Only positive excursions are limited. Check diode current and pulse ratings in a real design.',
        [['Input peak (V)',1,5,0.1,2],['Clamp (V)',0.2,0.9,0.1,0.6]],voltage,
        (a,b)=>timed(t=>[a*sine(t),Math.min(a*sine(t),b)]));
    register('divider',"11-14 11-15 16-10 19-2 21-6",'divider','Voltage division','Try equal resistor values, then double R2.',
        'A 1 V peak sinusoid drives R1 and R2 in series. The output is the fraction R2/(R1+R2) of the input. A finite load would appear in parallel with R2.',
        [['R1 (kΩ)',1,10,1,2],['R2 (kΩ)',1,10,1,4]],voltage,(a,b)=>sinusoid(b/(a+b),1,2));
    register('diff',"5-11 5-34",'diff','Current steering','Increase the differential input until the output begins to compress.',
        'For matched active BJTs at VT = 26 mV, the right collector rises by R × Itail × tanh((A−B)/(2VT))/2 from its bias point. R = 1 kΩ. Assume adequate headroom.',
        [['Peak A − B (mV)',5,180,5,60],['Tail current (mA)',0.1,2,0.1,1]],['A − B','mV','Output change','mV'],
        (a,b)=>timed(t=>[a*sine(t),500*b*Math.tanh(a*sine(t)/52)]));
    register('mirror',"5-12 5-39",'mirror','Current lost to the bases','Watch the output approach the reference as β rises.',
        'Identical active transistors share a base voltage. Both draw base current, so Iout = Iref × β/(β+2). Neglect Early effect and dynamic storage.',
        [['Forward β',10,200,5,50],['Reference peak (mA)',1,5,0.5,2]],['Reference','mA','Mirrored','mA'],
        (a,b)=>timed(t=>{const i=b*(0.6+0.4*sine(t));return [i,i*a/(a+2)];}));
    register('pair',"5-29 7-2 7-5 16-8 28-2 28-5",'pair','Crossover dead zone','Look at the output as the input crosses zero.',
        'An unbiased complementary pair with a fixed junction drop models class B crossover. Real class AB bias makes this dead zone smaller. Assume ample supply headroom.',
        [['Peak input (V)',1,5,0.1,2],['Junction drop (V)',0.3,0.8,0.05,0.65]],voltage,
        (a,b)=>timed(t=>{const v=a*sine(t);return [v,Math.sign(v)*Math.max(0,Math.abs(v)-b)];}));
    register('quant',"17-1 17-2 17-4 17-5 17-6 17-10 17-14 17-15 17-16 12-8 11-8 11-9",'quant','Sampling and quantization','Reduce the bit depth and look for longer runs of the same code.',
        'A unipolar 0–1 V converter samples a 1 kHz sine. Codes truncate toward zero with a 1/2ᴺ V step. The second trace is a held ideal DAC reconstruction. No noise or nonlinearity.',
        [['Bits',2,10,1,4],['Rate (kS/s)',4,40,1,16]],['Analog','V','Reconstructed','V'],
        (a,b)=>timed(t=>{const sample=(1+sine(Math.floor(t*2*b)/(2*b)))/2,N=2**a;return [(1+sine(t))/2,Math.min(N-1,Math.floor(sample*N))/N];}));
    register('pwm',"9-13 16-4 28-6 25-6 26-1 26-8 13-14",'pwm','From a ramp to a pulse','Raise the control level. See how long the output stays high.',
        'A comparator goes high while a 0–1 V sawtooth is below the control level. Logic output is 3.3 V. Switching delays and dead time are omitted.',
        [['Level (mV)',100,900,50,400],['Carrier (kHz)',1,20,1,5]],['Ramp','V','PWM','V'],
        (a,b)=>timed(t=>{const v=t*2%1;return [v,v<a/1000?3.3:0];},'0 to '+Number((2/b).toPrecision(3))+' ms'));
    register('led',"5-36 5-37 25-7 26-2",'led','Pulsed LED current','Watch how R sets the height of each pulse.',
        'A 5 V source drives an LED with assumed 2 V drop through an ideal switch. Current is (5 − 2)/R while on. Check the actual forward voltage and ratings.',
        [['Series R (Ω)',150,600,10,300],power],['Gate','V','LED current','mA'],
        (a,b)=>timed(t=>[5*pulse(t,b/100),3000/a*pulse(t,b/100)]));
    register('delay',"19-8 20-5 20-6 20-9 24-9 30-1 30-2 30-5",'delay','The first reflection','Match the load to the line and watch the reflected pulse disappear.',
        'A matched source absorbs the return. A 1 V incident pulse travels down a lossless line. The reflected amplitude is (RL − Z₀)/(RL + Z₀) volts. Ignore loss and dispersion.',
        [['Load (Ω)',20,200,5,150],['Line Z₀ (Ω)',40,120,5,100]],['Incident','V','Return at source','V'],
        (a,b)=>timed(t=>[t>=0.1&&t<0.35?1:0,t>=0.5&&t<0.75?(a-b)/(a+b):0],'0 to 50 ns · 10 ns one way'));
    register('bridge',"18-7 18-3 26-4",'bridge','Bridge imbalance','Compare a small resistance change with the bridge supply.',
        'Three arms are R. Rx is R plus the indicated sinusoidal fractional change. The unloaded differential signal is Vs × (Rx/(R+Rx) − 1/2).',
        [['Excitation (V)',1,5,0.5,3],['Peak ΔR/R (%)',0.1,5,0.1,1]],['ΔR/R','%','A − B','mV'],
        (a,b)=>timed(t=>{const x=b*sine(t)/100;return [x*100,1000*a*x/(4+2*x)];}));
    register('log',"2-6 8-4",'log','Compress a positive signal','Increase the input and compare the voltage swings.',
        'Ideal feedback diode with thermal voltage 26 mV and ideality one. Vo = −VT ln(1 + Vin/(Rin Is)). Assume a positive input, stable temperature and adequate output swing.',
        [['Rin (kΩ)',1,20,1,10],['Saturation current (pA)',1,100,1,10]],['In','V','Output','mV'],
        (a,b)=>timed(t=>{const v=1+0.95*sine(t);return [v,-26*Math.log1p(v/(a*b*1e-9))];}));
    register('window',"2-10 15-3 24-2",'window','Two thresholds','Narrow the window and follow both crossings.',
        'Logic is high only for samples between the lower and upper thresholds. Both comparators are ideal. Practical supervisors add hysteresis and delay.',
        [['Lower (V)',0.1,1.4,0.1,0.8],['Upper (V)',1.6,2.9,0.1,2.2]],['Signal','V','Inside','V'],
        (a,b)=>timed(t=>{const v=1.5*(1+sine(t));return [v,v>a&&v<b?3.3:0];}));
    register('band',"5-20 8-2",'band','Cancel opposite temperature slopes','Adjust the weight until the reference is almost flat.',
        'Local linear example. Combine a 650 mV junction term falling 2 mV/°C with a scaled difference voltage increasing 0.2 mV/°C from 60 mV at 25 °C. Real curvature and mismatch remain.',
        [['Scale',5,15,0.5,9],['Temperature span (°C)',5,45,5,30]],['Temperature','°C','Reference','mV'],
        (a,b)=>timed(t=>{const x=b*sine(t);return [25+x,650-2*x+a*(60+0.2*x)];},'Two slow thermal cycles'));
    const drawings={
        lp:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Series resistance feeding a shunt capacitor",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "resistor", x: 108, y: 68, label: "R", labelPos: "top"},
                {key: "capacitor", x: 196, y: 131, label: "C", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        hp:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "AC coupling into a resistive load",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "capacitor", x: 108, y: 68, label: "C", labelPos: "top"},
                {key: "resistor", x: 196, y: 131, label: "R", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        divider:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Unloaded two-resistor voltage divider",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "resistor", x: 108, y: 68, label: "R1", labelPos: "top"},
                {key: "resistor", x: 196, y: 131, label: "R2", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        diode:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Constant-drop rectifier with a resistive load",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "diode", x: 108, y: 68, label: "D", labelPos: "top"},
                {key: "resistor", x: 196, y: 131, label: "RL", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        peak:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Diode charging an initially empty capacitor",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "diode", x: 108, y: 68, label: "D", labelPos: "top"},
                {key: "capacitor", x: 196, y: 131, label: "C", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        hold:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Briefly close the switch to sample a voltage",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "switch_spst", x: 108, y: 68, label: "Sample", labelPos: "top"},
                {key: "capacitor", x: 196, y: 131, label: "Hold", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        clip:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Series current limiter with a positive ground clamp",
            parts: [
                {key: "port", x: 29, y: 68, label: "In", labelPos: "top", rotate: 180},
                {key: "resistor", x: 108, y: 68, label: "R", labelPos: "top"},
                {key: "diode", x: 196, y: 131, label: "D", labelPos: "right", rotate: 90},
                {key: "port", x: 281, y: 68, label: "Out", labelPos: "top"},
                {key: "ground", x: 196, y: 183}
            ],
            wires: [
                [[44,68], [83,68]],
                [[133,68], [266,68]],
                [[196,68], [196,106]],
                [[196,156], [196,173]]
            ],
            dots: [[196,68]]
        }),
        decay:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Initially charged capacitor discharges into R",
            parts: [
                {key: "resistor", x: 208, y: 117, label: "R", labelPos: "right", rotate: 90},
                {key: "capacitor", x: 99, y: 117, label: "C", labelPos: "left", rotate: 90},
                {key: "port", x: 268, y: 57, label: "Out", labelPos: "top"},
                {key: "ground", x: 99, y: 182},
                {key: "ground", x: 208, y: 182}
            ],
            wires: [
                [[99,172], [99,142]],
                [[99,92], [99,57], [253,57]],
                [[208,57], [208,92]],
                [[208,142], [208,172]]
            ],
            dots: [[208,57]]
        }),
        pull:()=>ComponentModels.diagram({
            width: 316, height: 220, title: "Pulled-up output released by an open switch",
            parts: [
                {key: "port", x: 31, y: 44, label: "3.3 V", labelPos: "top", rotate: 180},
                {key: "resistor", x: 101, y: 44, label: "Rp", labelPos: "top"},
                {key: "capacitor", x: 206, y: 135, label: "Bus", labelPos: "right", rotate: 90},
                {key: "switch_spst", x: 124, y: 135, label: "Pull low", labelPos: "left", rotate: 90},
                {key: "port", x: 284, y: 79, label: "Out", labelPos: "top"},
                {key: "ground", x: 124, y: 191},
                {key: "ground", x: 206, y: 191}
            ],
            wires: [
                [[46,44], [76,44]],
                [[126,44], [166,44], [166,79]],
                [[124,110], [124,79], [269,79]],
                [[206,79], [206,110]],
                [[124,160], [124,181]],
                [[206,160], [206,181]]
            ],
            dots: [[166,79],[206,79]]
        }),
        ring:()=>ComponentModels.diagram({
            width: 316, height: 212, title: "A series RLC with output across C",
            parts: [
                {key: "port", x: 20, y: 62, label: "In", labelPos: "top", rotate: 180},
                {key: "resistor", x: 80, y: 62, label: "R", labelPos: "top"},
                {key: "inductor", x: 156, y: 62, label: "L", labelPos: "top"},
                {key: "capacitor", x: 222, y: 128, label: "C", labelPos: "right", rotate: 90},
                {key: "ground", x: 222, y: 183},
                {key: "port", x: 286, y: 62, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[35,62], [55,62]],
                [[105,62], [131,62]],
                [[181,62], [271,62]],
                [[222,62], [222,103]],
                [[222,153], [222,173]]
            ],
            dots: [[222,62]]
        }),
        sense:()=>ComponentModels.diagram({
            width: 316, height: 209, title: "Sense the voltage across a grounded shunt",
            parts: [
                {key: "isource", x: 94, y: 116, label: "I", labelPos: "left"},
                {key: "resistor", x: 198, y: 116, label: "Rs", labelPos: "right", rotate: 90},
                {key: "ground", x: 94, y: 176},
                {key: "ground", x: 198, y: 176},
                {key: "port", x: 277, y: 61, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[94,141], [94,166]],
                [[198,141], [198,166]],
                [[94,91], [94,61], [262,61]],
                [[198,61], [198,91]]
            ],
            dots: [[198,61]]
        }),
        droop:()=>ComponentModels.diagram({
            width: 316, height: 210, title: "Incremental current pulse drawn from an output capacitor",
            parts: [
                {key: "isource", x: 98, y: 119, label: "Load", labelPos: "left", rotate: 180},
                {key: "capacitor", x: 200, y: 119, label: "C", labelPos: "right", rotate: 90},
                {key: "ground", x: 98, y: 179},
                {key: "ground", x: 200, y: 179},
                {key: "port", x: 275, y: 61, label: "Rail", labelPos: "top"}
            ],
            wires: [
                [[98,94], [98,61], [260,61]],
                [[200,61], [200,94]],
                [[98,144], [98,169]],
                [[200,144], [200,169]]
            ],
            dots: [[200,61]]
        }),
        pwm:()=>ComponentModels.diagram({
            width: 316, height: 206, title: "Comparator checks the ramp against a fixed control voltage",
            parts: [
                {key: "comparator", x: 158, y: 115},
                {key: "port", x: 38, y: 105, label: "Ramp", labelPos: "top", rotate: 180},
                {key: "port", x: 93, y: 125, label: "Level", labelPos: "bottom", rotate: 180},
                {key: "port", x: 267, y: 115, label: "PWM", labelPos: "top"}
            ],
            wires: [
                [[53,105], [123,105]],
                [[108,125], [123,125]],
                [[193,115], [252,115]]
            ],
            dots: []
        }),
        compare:()=>ComponentModels.diagram({
            width: 316, height: 206, title: "Compare the input voltage against a fixed reference",
            parts: [
                {key: "comparator", x: 158, y: 115},
                {key: "port", x: 38, y: 105, label: "Ref", labelPos: "top", rotate: 180},
                {key: "port", x: 93, y: 125, label: "In", labelPos: "bottom", rotate: 180},
                {key: "port", x: 267, y: 115, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[53,105], [123,105]],
                [[108,125], [123,125]],
                [[193,115], [252,115]]
            ],
            dots: []
        }),
        gain:()=>ComponentModels.diagram({
            width: 316, height: 223, title: "Noninverting amplifier with grounded gain resistor",
            parts: [
                {key: "opamp", x: 151, y: 132},
                {key: "resistor", x: 155, y: 53, label: "Rf", labelPos: "top"},
                {key: "resistor", x: 70, y: 122, label: "Rg", labelPos: "left", rotate: 90},
                {key: "ground", x: 70, y: 193},
                {key: "port", x: 96, y: 142, label: "In", labelPos: "bottom", rotate: 180},
                {key: "port", x: 274, y: 132, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[70,97], [70,53], [130,53]],
                [[70,87], [104,87], [104,122], [116,122]],
                [[70,147], [70,183]],
                [[180,53], [226,53], [226,132]],
                [[186,132], [259,132]],
                [[111,142], [116,142]]
            ],
            dots: [[70,87],[226,132]]
        }),
        invert:()=>ComponentModels.diagram({
            width: 316, height: 215, title: "Inverting gain stage with resistive feedback",
            parts: [
                {key: "opamp", x: 160, y: 132},
                {key: "resistor", x: 158, y: 53, label: "Rf", labelPos: "top"},
                {key: "resistor", x: 73, y: 122, label: "Rin", labelPos: "top"},
                {key: "port", x: 21, y: 122, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 277, y: 132, label: "Out", labelPos: "top"},
                {key: "ground", x: 109, y: 187}
            ],
            wires: [
                [[36,122], [48,122]],
                [[98,122], [125,122]],
                [[111,122], [111,53], [133,53]],
                [[183,53], [232,53], [232,132]],
                [[195,132], [262,132]],
                [[125,142], [109,142], [109,177]]
            ],
            dots: [[111,122],[232,132]]
        }),
        log:()=>ComponentModels.diagram({
            width: 316, height: 215, title: "Inverting log amplifier with a feedback diode",
            parts: [
                {key: "opamp", x: 160, y: 132},
                {key: "diode", x: 158, y: 53, label: "D", labelPos: "top"},
                {key: "resistor", x: 73, y: 122, label: "Rin", labelPos: "top"},
                {key: "port", x: 21, y: 122, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 277, y: 132, label: "Out", labelPos: "top"},
                {key: "ground", x: 109, y: 187}
            ],
            wires: [
                [[36,122], [48,122]],
                [[98,122], [125,122]],
                [[111,122], [111,53], [133,53]],
                [[183,53], [232,53], [232,132]],
                [[195,132], [262,132]],
                [[125,142], [109,142], [109,177]]
            ],
            dots: [[111,122],[232,132]]
        }),
        tia:()=>ComponentModels.diagram({
            width: 316, height: 250, title: "Photocurrent flowing into an inverting input",
            parts: [
                {key: "opamp", x: 161, y: 129},
                {key: "resistor", x: 164, y: 55, label: "Rf", labelPos: "top"},
                {key: "isource", x: 57, y: 166, label: "I", labelPos: "left"},
                {key: "port", x: 280, y: 129, label: "Out", labelPos: "top"},
                {key: "ground", x: 57, y: 220},
                {key: "ground", x: 108, y: 220}
            ],
            wires: [
                [[57,141], [57,119], [126,119]],
                [[94,119], [94,55], [139,55]],
                [[189,55], [236,55], [236,129]],
                [[196,129], [265,129]],
                [[57,191], [57,210]],
                [[126,139], [108,139], [108,210]]
            ],
            dots: [[94,119],[236,129]]
        }),
        bridge:()=>ComponentModels.diagram({
            width: 316, height: 260, title: "Wheatstone bridge sensed between its two midpoints",
            parts: [
                {key: "port", x: 30, y: 42, label: "Vs", labelPos: "top", rotate: 180},
                {key: "resistor", x: 96, y: 95, label: "R", labelPos: "left", rotate: 90},
                {key: "resistor", x: 96, y: 179, label: "Rx", labelPos: "left", rotate: 90},
                {key: "resistor", x: 222, y: 95, label: "R", labelPos: "right", rotate: 90},
                {key: "resistor", x: 222, y: 179, label: "R", labelPos: "right", rotate: 90},
                {key: "port", x: 139, y: 137, label: "A", labelPos: "top"},
                {key: "port", x: 178, y: 137, label: "B", labelPos: "top", rotate: 180},
                {key: "ground", x: 96, y: 234},
                {key: "ground", x: 222, y: 234}
            ],
            wires: [
                [[45,42], [222,42], [222,70]],
                [[96,42], [96,70]],
                [[96,120], [96,154]],
                [[222,120], [222,154]],
                [[96,137], [124,137]],
                [[222,137], [193,137]],
                [[96,204], [96,224]],
                [[222,204], [222,224]]
            ],
            dots: [[96,42],[96,137],[222,137]]
        }),
        ce:()=>ComponentModels.diagram({
            width: 316, height: 243, title: "Common emitter with collector load",
            parts: [
                {key: "npn", x: 139, y: 155},
                {key: "resistor", x: 154, y: 81, label: "Rc", labelPos: "left", rotate: 90},
                {key: "port", x: 41, y: 155, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 275, y: 113, label: "Out", labelPos: "top"},
                {key: "port", x: 93, y: 40, label: "VCC", labelPos: "bottom", rotate: 180},
                {key: "ground", x: 154, y: 215}
            ],
            wires: [
                [[108,40], [154,40], [154,56]],
                [[154,106], [154,120]],
                [[154,113], [260,113]],
                [[56,155], [114,155]],
                [[154,190], [154,205]]
            ],
            dots: [[154,113]]
        }),
        cs:()=>ComponentModels.diagram({
            width: 316, height: 243, title: "Common source with drain load",
            parts: [
                {key: "nmos", x: 139, y: 155},
                {key: "resistor", x: 154, y: 81, label: "Rd", labelPos: "left", rotate: 90},
                {key: "port", x: 41, y: 155, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 275, y: 113, label: "Out", labelPos: "top"},
                {key: "port", x: 93, y: 40, label: "VDD", labelPos: "bottom", rotate: 180},
                {key: "ground", x: 154, y: 215}
            ],
            wires: [
                [[108,40], [154,40], [154,56]],
                [[154,106], [154,120]],
                [[154,113], [260,113]],
                [[56,155], [114,155]],
                [[154,190], [154,205]]
            ],
            dots: [[154,113]]
        }),
        bjt:()=>ComponentModels.diagram({
            width: 316, height: 250, title: "A base resistor sets the current into the switch",
            parts: [
                {key: "npn", x: 165, y: 156},
                {key: "resistor", x: 180, y: 81, label: "1 kΩ", labelPos: "left", rotate: 90},
                {key: "resistor", x: 90, y: 156, label: "Rb", labelPos: "top"},
                {key: "port", x: 31, y: 156, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 274, y: 115, label: "Out", labelPos: "top"},
                {key: "port", x: 103, y: 42, label: "5 V", labelPos: "top", rotate: 180},
                {key: "ground", x: 180, y: 221}
            ],
            wires: [
                [[118,42], [180,42], [180,56]],
                [[180,106], [180,121]],
                [[180,115], [259,115]],
                [[46,156], [65,156]],
                [[115,156], [140,156]],
                [[180,191], [180,211]]
            ],
            dots: [[180,115]]
        }),
        led:()=>ComponentModels.diagram({
            width: 316, height: 285, title: "Switch an LED through its current limiting resistor",
            parts: [
                {key: "nmos", x: 150, y: 200},
                {key: "led", x: 165, y: 128, label: "LED", labelPos: "right", rotate: 90},
                {key: "resistor", x: 165, y: 60, label: "R", labelPos: "right", rotate: 90},
                {key: "port", x: 45, y: 200, label: "Gate", labelPos: "top", rotate: 180},
                {key: "port", x: 58, y: 26, label: "5 V", labelPos: "bottom", rotate: 180},
                {key: "ground", x: 165, y: 260}
            ],
            wires: [
                [[73,26], [165,26], [165,35]],
                [[165,85], [165,103]],
                [[165,153], [165,165]],
                [[60,200], [125,200]],
                [[165,235], [165,250]]
            ],
            dots: []
        }),
        follower:()=>ComponentModels.diagram({
            width: 316, height: 266, title: "Follower with a resistive load and AC-grounded supply",
            parts: [
                {key: "npn", x: 133, y: 101},
                {key: "port", x: 54, y: 101, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 82, y: 45, label: "VCC", labelPos: "top", rotate: 180},
                {key: "resistor", x: 148, y: 189, label: "RL", labelPos: "right", rotate: 90},
                {key: "port", x: 265, y: 149, label: "Out", labelPos: "top"},
                {key: "ground", x: 148, y: 240}
            ],
            wires: [
                [[97,45], [148,45], [148,66]],
                [[69,101], [108,101]],
                [[148,136], [148,164]],
                [[148,149], [250,149]],
                [[148,214], [148,230]]
            ],
            dots: [[148,149]]
        }),
        mf:()=>ComponentModels.diagram({
            width: 316, height: 266, title: "Follower with a resistive load and AC-grounded supply",
            parts: [
                {key: "nmos", x: 133, y: 101},
                {key: "port", x: 54, y: 101, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 82, y: 45, label: "VDD", labelPos: "top", rotate: 180},
                {key: "resistor", x: 148, y: 189, label: "RL", labelPos: "right", rotate: 90},
                {key: "port", x: 265, y: 149, label: "Out", labelPos: "top"},
                {key: "ground", x: 148, y: 240}
            ],
            wires: [
                [[97,45], [148,45], [148,66]],
                [[69,101], [108,101]],
                [[148,136], [148,164]],
                [[148,149], [250,149]],
                [[148,214], [148,230]]
            ],
            dots: [[148,149]]
        }),
        cb:()=>ComponentModels.diagram({
            width: 316, height: 235, title: "Common base with emitter input and AC-grounded base",
            parts: [
                {key: "npn", x: 142, y: 153},
                {key: "resistor", x: 157, y: 79, label: "Rc", labelPos: "left", rotate: 90},
                {key: "port", x: 227, y: 43, label: "VCC", labelPos: "top"},
                {key: "ground", x: 90, y: 199},
                {key: "port", x: 266, y: 111, label: "Out", labelPos: "top"},
                {key: "port", x: 253, y: 205, label: "In", labelPos: "top"}
            ],
            wires: [
                [[212,43], [157,43], [157,54]],
                [[157,104], [157,118]],
                [[157,111], [251,111]],
                [[117,153], [90,153], [90,189]],
                [[157,188], [157,205], [238,205]]
            ],
            dots: [[157,111]]
        }),
        diff:()=>ComponentModels.diagram({
            width: 316, height: 280, title: "Matched differential pair with ideal tail sink",
            parts: [
                {key: "npn", x: 92, y: 141},
                {key: "npn", x: 224, y: 141, mirror: true},
                {key: "resistor", x: 107, y: 74, label: "R", labelPos: "left", rotate: 90},
                {key: "resistor", x: 209, y: 74, label: "R", labelPos: "right", rotate: 90},
                {key: "port", x: 28, y: 141, label: "A", labelPos: "top", rotate: 180},
                {key: "port", x: 288, y: 141, label: "B", labelPos: "bottom"},
                {key: "port", x: 48, y: 39, label: "VCC", labelPos: "bottom", rotate: 180},
                {key: "isource", x: 158, y: 220, label: "Tail", labelPos: "left", rotate: 180},
                {key: "port", x: 235, y: 257, label: "VEE", labelPos: "top"},
                {key: "port", x: 276, y: 104, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[63,39], [209,39], [209,49]],
                [[107,39], [107,49]],
                [[107,99], [107,106]],
                [[209,99], [209,106]],
                [[209,104], [261,104]],
                [[43,141], [67,141]],
                [[273,141], [249,141]],
                [[107,176], [107,183], [209,183], [209,176]],
                [[158,183], [158,195]],
                [[158,245], [158,257], [220,257]]
            ],
            dots: [[107,39],[209,104],[158,183]]
        }),
        mirror:()=>ComponentModels.diagram({
            width: 316, height: 230, title: "A matched base pair with the first collector diode connected",
            parts: [
                {key: "npn", x: 99, y: 139, mirror: true},
                {key: "npn", x: 217, y: 139},
                {key: "port", x: 34, y: 60, label: "Iref", labelPos: "top", rotate: 180},
                {key: "port", x: 280, y: 60, label: "Iout", labelPos: "top"},
                {key: "ground", x: 84, y: 202},
                {key: "ground", x: 232, y: 202}
            ],
            wires: [
                [[49,60], [84,60], [84,104]],
                [[84,82], [154,82], [154,139]],
                [[124,139], [192,139]],
                [[232,104], [232,60], [265,60]],
                [[84,174], [84,192]],
                [[232,174], [232,192]]
            ],
            dots: [[84,82],[154,139]]
        }),
        pair:()=>ComponentModels.diagram({
            width: 316, height: 280, title: "Unbiased complementary emitter follower driving RL",
            parts: [
                {key: "npn", x: 130, y: 93},
                {key: "pnp", x: 130, y: 200, rotate: 180, mirror: true},
                {key: "port", x: 36, y: 145, label: "In", labelPos: "top", rotate: 180},
                {key: "port", x: 77, y: 46, label: "+V", labelPos: "top", rotate: 180},
                {key: "port", x: 77, y: 248, label: "−V", labelPos: "top", rotate: 180},
                {key: "resistor", x: 230, y: 200, label: "RL", labelPos: "right", rotate: 90},
                {key: "ground", x: 230, y: 254},
                {key: "port", x: 283, y: 145, label: "Out", labelPos: "top"}
            ],
            wires: [
                [[92,46], [145,46], [145,58]],
                [[145,128], [145,165]],
                [[145,145], [268,145]],
                [[230,145], [230,175]],
                [[230,225], [230,244]],
                [[145,235], [145,248], [92,248]],
                [[105,93], [76,93], [76,200], [105,200]],
                [[51,145], [76,145]]
            ],
            dots: [[76,145],[145,145],[230,145]]
        }),
        cg:()=>ComponentModels.diagram({
            width: 316, height: 235, title: "Common gate with source input and AC-grounded gate",
            parts: [
                {key: "nmos", x: 142, y: 153},
                {key: "resistor", x: 157, y: 79, label: "Rd", labelPos: "left", rotate: 90},
                {key: "port", x: 227, y: 43, label: "VDD", labelPos: "top"},
                {key: "ground", x: 90, y: 199},
                {key: "port", x: 266, y: 111, label: "Out", labelPos: "top"},
                {key: "port", x: 253, y: 205, label: "In", labelPos: "top"}
            ],
            wires: [
                [[212,43], [157,43], [157,54]],
                [[157,104], [157,118]],
                [[157,111], [251,111]],
                [[117,153], [90,153], [90,189]],
                [[157,188], [157,205], [238,205]]
            ],
            dots: [[157,111]]
        })
    };
    const paths={
        quant:['Signal',['Sample','and hold'],['Quantize','and hold'],'DAC out'],
        delay:['Pulse',['Matched','source'],['Line','Z₀'],'Load RL'],
        window:['Signal',['Check','both limits'],['Both','true?'],'Logic'],
        band:['Temp.',['Junction','and ΔV'],['Scale ΔV','and add'],'Vref']
    };
    function circuit(key){
        const id=examples[key].model;
        if(drawings[id])return drawings[id]();
        const A=root.GridArt,C=A.INK,[input,a,b,out]=paths[id];
        const arrow={arrow:'end',color:C.wire};
        return A.svg(316,196,examples[key].name+' signal path',
            A.text(50,34,input,{size:14}),A.line(50,46,50,70,arrow),
            A.box(7,70,93,59,a,{size:14,color:C.wire}),A.line(100,99,161,99,arrow),
            A.box(161,70,102,59,b,{size:14,color:C.wire}),A.line(210,129,210,158,arrow),
            A.text(210,180,out,{size:14,color:C.wire}),
            id==='delay'?[A.line(263,99,290,99),A.line(290,99,290,19),A.line(290,19,131,19),
                A.line(131,19,131,83,{arrow:'end',color:C.warn}),A.text(192,42,'Return',{color:C.warn})]:[]);
    }
    function trace(key,a,b,separate=false){
        const m=examples[key], [x0,y0]=m.inputs.map(row=>row[4]);
        const start=m.evaluate(x0,y0), live=m.evaluate(a,b);
        const [il,iu,ol,ou]=m.units;
        // Filter and PWM models express time as a fraction of two cycles.
        // Keep the physical window at the initial duration even as frequency changes.
        const ratio=key==='lp'||key==='hp'?a/x0:key==='pwm'?b/y0:1;
        const M=400;
        function sample(model,speed){
            const input=[],output=[];
            for(let i=0;i<=M;i++){
                const [x,y]=model.fn(i*speed/M);
                input.push(x);
                output.push(y);
            }
            return [input,output];
        }
        const [input,output]=sample(live,ratio);
        const [originalIn,originalOut]=sample(start,1);
        function channel(series,original,label,unit,instant){
            function points(samples){
                const path=[];
                samples.forEach((v,i)=>{
                    if(i && instant && v!==samples[i-1])path.push([i/M,samples[i-1]]);
                    path.push([i/M,v]);
                });
                return path;
            }
            return {label,unit,points:points(series),reference:points(original)};
        }
        const tracks=[
            channel(input,originalIn,il,iu,['edge','pull','rise','sw','bjt','droop','ring','led','delay'].includes(key)),
            channel(output,originalOut,ol,ou,['hold','compare','quant','pwm','window','led','sw','bjt','delay'].includes(key))
        ];
        if(iu===ou && !separate){
            const limits=root.GridArt.scopeRange([...originalIn,...originalOut,0],[...input,...output,0]);
            for(const tr of tracks)tr.range=limits;
        }
        const graph=root.GridArt.scope(m.name+' · '+il+' and '+ol,start.time,tracks);
        const fmt=value=>String(Number(value.toPrecision(4)));
        const min=Math.min(...output),max=Math.max(...output);
        const readout=ol+'   '+fmt(min)+' to '+fmt(max)+' '+ou+'   ·   '+fmt(max-min)+' '+ou+' peak to peak';
        return {svg:graph,output,readout};
    }
    function mount(host,moduleId,lessonId){
        const key=pages.get(moduleId+'-'+lessonId);
        // A complementary calculator can keep the circuit lab. The injected
        // lab itself still matches this guard, so mounting twice is harmless.
        if(!key || host.querySelector('.response-lab:not([data-keep-signal-lab])'))return;
        const m=examples[key];
        const card=document.createElement('section');
        card.className='card response-lab';
        card.dataset.example=key;
        const canZoom=m.units[1]===m.units[3];
        let separate=['ce','cs','cb','cg','diff'].includes(key);
        card.innerHTML='<div class="lab-header"><span>Signal lab</span><div>'+(canZoom?'<button class="lab-zoom" type="button"></button>':'')+'<button class="lab-reset" type="button">Reset</button></div></div>'+
            '<h3>'+m.name+'</h3><p>'+m.prompt+'</p>'+
            '<div class="response-pair"><div class="lab-drawing">'+circuit(key)+'</div><div class="ga-figure lab-plot"></div></div>'+
            '<div class="lab-sliders">'+m.inputs.map(([label,min,max,step,value],i)=>
                '<div><label for="response-var-'+i+'">'+label+'</label><output for="response-var-'+i+'"></output>'+
                '<input id="response-var-'+i+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></div>').join('')+'</div>'+
            `<p class="lab-result"></p><p class="figure-caption">Solid traces show the current setting. Dashed violet marks the start. Time stays fixed and the vertical limits expand in steps when needed. ${m.scope}</p>`;
        const fields=[...card.querySelectorAll('input')],values=card.querySelectorAll('output');
        function refresh(){
            const args=fields.map((field,i)=>{
                values[i].textContent=field.value;
                return Number(field.value);
            });
            const data=trace(key,...args,separate);
            if(canZoom){
                const button=card.querySelector('.lab-zoom');
                button.textContent=separate?'Match scales':'Fit each trace';
                button.title=separate?'Using separate vertical scales':'Using one vertical scale';
            }
            card.querySelector('.lab-plot').innerHTML=data.svg;
            card.querySelector('.lab-result').textContent=data.readout;
        }
        for(const e of fields)e.addEventListener('input',refresh);
        if(canZoom)card.querySelector('.lab-zoom').addEventListener('click',()=>{
            separate=!separate;
            refresh();
        });
        card.querySelector('.lab-reset').addEventListener('click',()=>{
            separate=['ce','cs','cb','cg','diff'].includes(key);
            for(const field of fields)field.value=field.defaultValue;
            refresh();
        });
        const page=host.querySelector('.lesson-content')||host;
        // A lesson can mark the card the lab should follow.
        const first=page.querySelector(':scope > .card[data-lab-after]')||page.querySelector(':scope > .card');
        const before=page.querySelector(':scope > h3');
        if(first)first.after(card);
        else if(before)before.before(card);
        else page.appendChild(card);
        refresh();
    }
    root.ResponseLabs={examples,pages,circuit,trace,mount};
})(typeof window==='undefined'?globalThis:window);
