// Circuits that more than one lesson can use. Sources and omitted implementation
// details belong in the captions beside them.
(function(){
const S=AD.Schematic;
const show = (host, spec) => { host.innerHTML = ComponentModels.diagram(spec); };

// Inverting amplifier. rin, rf: resistor values with units.
S.invertingAmp = (host, { rin, rf, note = 'Gain = −Rf / Rin', title = 'Inverting amplifier' }) => show(host, {
    width: 295, height: 203,
    title,
    parts: [
        { key: 'port', x: 20, y: 110, rotate: 180, label: 'Vin', labelPos: 'top', labelDy: 12 },
        { key: 'resistor', x: 75, y: 110, label: 'Rin', value: rin, labelPos: 'top', labelDy: -4 },
        { key: 'opamp', x: 180, y: 120 },
        { key: 'port', x: 270, y: 120, label: 'Vout', labelPos: 'top', labelDy: 12 },
        { key: 'resistor', x: 180, y: 50, label: 'Rf', value: rf, labelPos: 'top', labelDy: -4 },
        { key: 'ground', x: 145, y: 165 }
    ],
    wires: [
        [[35,110],[50,110]], [[100,110],[145,110]], [[215,120],[255,120]], [[120,110],[120,50],[155,50]],
        [[205,50],[240,50],[240,120]], [[145,130],[145,155]]
    ],
    dots: [[120,110], [240,120]],
    texts: [{ x: 116, y: 126, text: 'V≈0', size: 12, color: '#e6edf3', anchor: 'end' }, { x: 147.5, y: 193, text: note, size: 12 }]
});
// Non-inverting amplifier. rin, rf: resistor values with units.
S.nonInvertingAmp = (host, { rin, rf, note = 'Gain = 1 + Rf / Rin', title = 'Non-inverting amplifier' }) => show(host, {
    width: 270, height: 252,
    title,
    parts: [
        { key: 'port', x: 40, y: 50, rotate: 180, label: 'Vin', labelPos: 'top', labelDy: 12 },
        { key: 'opamp', x: 150, y: 60, mirror: true, rotate: 180 },
        { key: 'resistor', x: 165, y: 125, label: 'Rf', value: rf, labelPos: 'bottom' },
        { key: 'resistor', x: 115, y: 165, rotate: 90, label: 'Rin', value: rin, labelPos: 'left' },
        { key: 'ground', x: 115, y: 210 },
        { key: 'port', x: 245, y: 60, label: 'Vout', labelPos: 'top', labelDy: 12 }
    ],
    wires: [
        [[55,50],[115,50]], [[115,70],[115,140]], [[115,125],[140,125]], [[190,125],[215,125],[215,60]],
        [[185,60],[230,60]], [[115,190],[115,200]]
    ],
    dots: [[115,125], [215,60]],
    texts: [{ x: 135, y: 242, text: note, size: 12 }]
});
// A synchronous buck stage. battery: a battery takes the place of the load. loop: arrows mark the fast current loop.
S.halfBridgeTemplate = (host, { battery = false, loop = false, title = 'Half bridge with its input capacitor, inductor and output capacitor.' } = {}) => show(host, {
    width: battery ? 372 : 350, height: 355,
    title,
    parts: [
        { key: 'port', x: 24, y: 25, rotate: 270, label: 'Vhigh', labelPos: 'right', labelDy: 9, labelDx: -6 },
        { key: 'capacitor', x: 24, y: 190, rotate: 90, label: 'Cin', labelPos: 'right', labelDy: 9, labelDx: 6 },
        { key: 'nmos', x: 140, y: 110, label: 'QH', labelPos: 'right', labelDy: 9 },
        { key: 'nmos', x: 140, y: 265, label: 'QL', labelPos: 'right', labelDy: 9 },
        { key: 'port', x: 80, y: 110, rotate: 180, label: 'GH', labelPos: 'top', labelDy: 12 },
        { key: 'port', x: 80, y: 265, rotate: 180, label: 'GL', labelPos: 'top', labelDy: 12 },
        { key: 'ground', x: 155, y: 335 },
        { key: 'inductor', x: 205, y: 190, label: 'L1', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 245, y: 255, rotate: 90, label: 'Cout', labelPos: 'left', labelDy: 9, labelDx: -6 },
        { key: 'ground', x: 245, y: 335 },
        { key: 'port', x: 300, y: 145, rotate: 270, label: 'Vlow', labelPos: 'right', labelDy: 9, labelDx: -6 },
        battery ? { key: 'battery', x: 300, y: 255, label: 'Battery', labelPos: 'right', labelDx: -6, labelDy: 18 }
            : { key: 'resistor', x: 300, y: 255, rotate: 90, label: 'Load', labelPos: 'right', labelDy: 9, labelDx: -9 },
        { key: 'ground', x: 300, y: 335 }
    ],
    wires: [
        [[24,40],[24,165]], [[24,50],[155,50],[155,75]], [[95,110],[115,110]], [[95,265],[115,265]],
        [[155,145],[155,230]], [[155,300],[155,325]], [[24,215],[24,325],[155,325]],
        [[155,190],[180,190]], [[230,190],[300,190]], [[245,190],[245,230]], [[245,280],[245,325]],
        [[300,160],[300,230]], [[300,280],[300,325]]
    ],
    dots: [[24,50], [155,190], [155,325], [245,190], [300,190]],
    arrows: loop ? [{ x: 90, y: 50, dir: 'E' }, { x: 155, y: 166, dir: 'S' }, { x: 155, y: 212, dir: 'S' }, { x: 90, y: 325, dir: 'W' }, { x: 24, y: 120, dir: 'N' }] : [],
    texts: [
        { x: 162, y: 181, text: 'SW', size: 12, anchor: 'start' },
        ...(loop ? [{ x: 97, y: 187, text: 'Fast', size: 12, color: '#fbbf24' }, { x: 97, y: 202, text: 'loop', size: 12, color: '#fbbf24' }] : [])
    ]
});
// Three half bridges with a shunt under each.
S.threePhaseTemplate = (host, title = 'Three-phase bridge. Each leg has an upper and a lower switch and drives one motor phase.') => show(host, {
    width: 372, height: 415,
    title,
    parts: [
        { key: 'port', x: 18, y: 25, rotate: 270, label: 'VDC', labelPos: 'right', labelDy: 9, labelDx: -6 },
        { key: 'capacitor', x: 18, y: 160, rotate: 90, label: 'Cdc', labelPos: 'right', labelDy: 9, labelDx: 6 },
        { key: 'ground', x: 18, y: 315 },
        { key: 'nmos', x: 90, y: 110, label: 'QHU', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'nmos', x: 90, y: 210, label: 'QLU', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'port', x: 45, y: 110, rotate: 180, label: 'GHU', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'port', x: 45, y: 210, rotate: 180, label: 'GLU', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'resistor', x: 105, y: 275, rotate: 90, label: 'RsU', labelPos: 'left', labelDy: 9, labelDx: 9 },
        { key: 'ground', x: 105, y: 315 },
        { key: 'nmos', x: 200, y: 110, label: 'QHV', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'nmos', x: 200, y: 210, label: 'QLV', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'port', x: 155, y: 110, rotate: 180, label: 'GHV', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'port', x: 155, y: 210, rotate: 180, label: 'GLV', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'resistor', x: 215, y: 275, rotate: 90, label: 'RsV', labelPos: 'left', labelDy: 9, labelDx: 9 },
        { key: 'ground', x: 215, y: 315 },
        { key: 'nmos', x: 310, y: 110, label: 'QHW', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'nmos', x: 310, y: 210, label: 'QLW', labelPos: 'top', labelDx: -7, labelDy: 18 },
        { key: 'port', x: 265, y: 110, rotate: 180, label: 'GHW', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'port', x: 265, y: 210, rotate: 180, label: 'GLW', labelPos: 'top', labelDy: 13, labelDx: -1 },
        { key: 'resistor', x: 325, y: 275, rotate: 90, label: 'RsW', labelPos: 'left', labelDy: 9, labelDx: 9 },
        { key: 'ground', x: 325, y: 315 }
    ],
    blocks: [
        { x: 237, y: 373, w: 256, h: 56 }
    ],
    wires: [
        [[18,40],[18,135]], [[18,185],[18,305]], [[18,50],[325,50],[325,75]], [[105,50],[105,75]],
        [[215,50],[215,75]], [[60,110],[65,110]], [[60,210],[65,210]], [[105,145],[105,175]],
        [[105,160],[127,160],[127,345]], [[105,245],[105,250]], [[105,300],[105,305]], [[170,110],[175,110]],
        [[170,210],[175,210]], [[215,145],[215,175]], [[215,160],[237,160],[237,345]], [[215,245],[215,250]],
        [[215,300],[215,305]], [[280,110],[285,110]], [[280,210],[285,210]], [[325,145],[325,175]],
        [[325,160],[347,160],[347,345]], [[325,245],[325,250]], [[325,300],[325,305]]
    ],
    dots: [[18,50], [105,50], [215,50], [105,160], [215,160], [325,160]],
    texts: [{ x: 127, y: 360, text: 'U', size: 12 }, { x: 237, y: 360, text: 'V', size: 12 }, { x: 347, y: 360, text: 'W', size: 12 }, { x: 237, y: 387, text: 'Three-phase motor', size: 13, weight: 'bold', color: '#6ee7ff' }]
});
// Full bridge that drives a series capacitor and a coil.
S.fullBridgeTemplate = (host, title = 'Full bridge driving the transmitter coil. Cseries and Ltx sit between the two switch nodes.') => show(host, {
    width: 372, height: 330,
    title,
    parts: [
        { key: 'port', x: 20, y: 25, rotate: 270, label: 'Vdc', labelPos: 'right', labelDy: 9, labelDx: -6 },
        { key: 'capacitor', x: 20, y: 175, rotate: 90, label: 'Cdc', labelPos: 'right', labelDy: 9, labelDx: 6 },
        { key: 'ground', x: 20, y: 305 },
        { key: 'nmos', x: 105, y: 110, label: 'Q1', labelPos: 'right', labelDy: 9 },
        { key: 'nmos', x: 105, y: 240, label: 'Q2', labelPos: 'right', labelDy: 9 },
        { key: 'nmos', x: 295, y: 110, mirror: true, label: 'Q3', labelPos: 'left', labelDy: 9 },
        { key: 'nmos', x: 295, y: 240, mirror: true, label: 'Q4', labelPos: 'left', labelDy: 9 },
        { key: 'port', x: 60, y: 110, rotate: 180, label: 'GH1', labelPos: 'top', labelDy: 12, labelDx: -3 },
        { key: 'port', x: 60, y: 240, rotate: 180, label: 'GL1', labelPos: 'top', labelDy: 12, labelDx: -3 },
        { key: 'port', x: 340, y: 110, label: 'GH2', labelPos: 'top', labelDy: 12, labelDx: 3 },
        { key: 'port', x: 340, y: 240, label: 'GL2', labelPos: 'top', labelDy: 12, labelDx: 3 },
        { key: 'ground', x: 120, y: 305 },
        { key: 'ground', x: 280, y: 305 },
        { key: 'capacitor', x: 165, y: 175, label: 'Cseries', labelPos: 'top', labelDy: 14 },
        { key: 'inductor', x: 235, y: 175, label: 'Ltx', labelPos: 'top', labelDy: 14 }
    ],
    wires: [
        [[20,40],[20,150]], [[20,200],[20,295]], [[20,50],[280,50],[280,75]], [[120,50],[120,75]],
        [[75,110],[80,110]], [[75,240],[80,240]], [[320,110],[325,110]], [[320,240],[325,240]],
        [[120,145],[120,205]], [[280,145],[280,205]], [[120,275],[120,295]], [[280,275],[280,295]],
        [[120,175],[140,175]], [[190,175],[210,175]], [[260,175],[280,175]]
    ],
    dots: [[20,50], [120,50], [120,175], [280,175]],
    texts: [{ x: 112, y: 179, text: 'SW1', size: 12, anchor: 'end' }, { x: 288, y: 179, text: 'SW2', size: 12, anchor: 'start' }]
});
// Bootstrap supply of a half-bridge gate driver.
S.bootstrapTemplate = (host, title = 'Bootstrap supply of a half-bridge driver. Dboot charges Cboot from VDRV while VS is low. Cboot then feeds the high-side driver between VB and VS.') => show(host, {
    width: 368, height: 325,
    title,
    parts: [
        { key: 'vsource', x: 28, y: 255, label: 'VDRV', labelPos: 'right', labelDy: 9, labelDx: -3 },
        { key: 'ground', x: 28, y: 305 },
        { key: 'capacitor', x: 115, y: 255, rotate: 90, label: 'Cdrv', labelPos: 'right', labelDy: 9, labelDx: 6 },
        { key: 'ground', x: 115, y: 305 },
        { key: 'resistor', x: 85, y: 95, label: 'Rboot', labelPos: 'top', labelDy: 14 },
        { key: 'diode', x: 140, y: 95, label: 'Dboot', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 180, y: 135, rotate: 90, label: 'Cboot', labelPos: 'left', labelDy: 9, labelDx: -6 },
        { key: 'port', x: 130, y: 175, rotate: 180, label: 'VS / switch node', labelPos: 'bottom', labelDy: 4, labelDx: -10 },
        { key: 'ground', x: 250, y: 305 },
        { key: 'port', x: 335, y: 95, label: 'High-side', labelPos: 'top', labelDy: -4, value: 'gate' },
        { key: 'port', x: 335, y: 175, label: 'Low-side', labelPos: 'top', labelDy: -4, value: 'gate' }
    ],
    blocks: [
        { x: 250, y: 140, w: 90, h: 230 }
    ],
    wires: [
        [[28,230],[28,50],[205,50]], [[28,280],[28,295]], [[28,215],[115,215],[115,230]], [[115,280],[115,295]],
        [[60,50],[60,95]], [[110,95],[115,95]], [[165,95],[205,95]], [[180,95],[180,110]], [[180,160],[180,175]],
        [[145,175],[205,175]], [[250,255],[250,295]], [[295,95],[320,95]], [[295,175],[320,175]]
    ],
    dots: [[60,50], [28,215], [180,95], [180,175]],
    texts: [{ x: 211, y: 54, text: 'VCC', size: 12, anchor: 'start' }, { x: 211, y: 99, text: 'VB', size: 12, anchor: 'start' }, { x: 211, y: 179, text: 'VS', size: 12, anchor: 'start' }, { x: 289, y: 99, text: 'HO', size: 12, anchor: 'end' }, { x: 289, y: 179, text: 'LO', size: 12, anchor: 'end' }, { x: 250, y: 246, text: 'COM', size: 12 }, { x: 250, y: 134, text: 'Half-bridge', size: 12, weight: 'bold' }, { x: 250, y: 150, text: 'gate driver', size: 12 }]
});
// Single-phase diode bridge with a capacitor input.
S.bridgeRectifierTemplate = (host, title = 'Diode bridge with a capacitor input. D1 and D4 conduct on one half cycle, D2 and D3 on the other. The DC return is not earth.') => show(host, {
    width: 372, height: 320,
    title,
    parts: [
        { key: 'diode', x: 45, y: 105, rotate: 270, label: 'D1', labelPos: 'right', labelDy: 9 },
        { key: 'diode', x: 185, y: 105, rotate: 270, label: 'D2', labelPos: 'right', labelDy: 9 },
        { key: 'diode', x: 45, y: 215, rotate: 270, label: 'D3', labelPos: 'right', labelDy: 9 },
        { key: 'diode', x: 185, y: 215, rotate: 270, label: 'D4', labelPos: 'right', labelDy: 9 },
        { key: 'acsource', x: 115, y: 160, rotate: 270, label: 'AC input', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 265, y: 160, rotate: 90, label: 'Cbulk', labelPos: 'left', labelDy: 9, labelDx: -6 },
        { key: 'resistor', x: 320, y: 160, rotate: 90, label: 'Load', labelPos: 'right', labelDy: 9, labelDx: -9 },
        { key: 'port', x: 320, y: 25, rotate: 270, label: 'DC +', labelPos: 'right', labelDy: 9, labelDx: -6 },
        { key: 'port', x: 320, y: 295, rotate: 90, label: 'DC −', labelPos: 'right', labelDy: 9, labelDx: -6 }
    ],
    wires: [
        [[45,80],[45,50],[320,50]], [[185,50],[185,80]], [[45,130],[45,190]], [[185,130],[185,190]],
        [[45,160],[90,160]], [[140,160],[185,160]], [[45,240],[45,270],[320,270]], [[185,240],[185,270]],
        [[265,50],[265,135]], [[265,185],[265,270]], [[320,40],[320,135]], [[320,185],[320,280]]
    ],
    dots: [[45,160], [185,160], [185,50], [185,270], [265,50], [265,270], [320,50], [320,270]]
});
// Boost converter power stage.
S.boostPowerTemplate = (host, title = 'Boost converter. Q1 connects the switch node to ground. D1 conducts from the switch node to the output.') => show(host, {
    width: 368, height: 280,
    title,
    parts: [
        { key: 'vsource', x: 25, y: 125, label: 'Vin', labelPos: 'right', labelDy: 9, labelDx: -3 },
        { key: 'ground', x: 25, y: 260 },
        { key: 'inductor', x: 90, y: 60, label: 'L1', labelPos: 'top', labelDy: 14 },
        { key: 'nmos', x: 150, y: 150, label: 'Q1', labelPos: 'right' },
        { key: 'ground', x: 165, y: 260 },
        { key: 'vsource', x: 90, y: 200, label: 'Vpwm', labelPos: 'right', labelDy: 9, labelDx: -3 },
        { key: 'ground', x: 90, y: 260 },
        { key: 'diode', x: 215, y: 60, label: 'D1', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 262, y: 195, rotate: 90, label: 'Cout', labelPos: 'left', labelDy: 9, labelDx: -6 },
        { key: 'ground', x: 262, y: 260 },
        { key: 'resistor', x: 320, y: 195, rotate: 90, label: 'Rload', labelPos: 'right', labelDy: 9, labelDx: -10 },
        { key: 'ground', x: 320, y: 260 }
    ],
    wires: [
        [[25,100],[25,60],[65,60]], [[25,150],[25,250]], [[115,60],[190,60]], [[165,60],[165,115]],
        [[165,185],[165,250]], [[90,175],[90,150],[125,150]], [[90,225],[90,250]], [[240,60],[320,60],[320,170]],
        [[262,60],[262,170]], [[262,220],[262,250]], [[320,220],[320,250]]
    ],
    dots: [[165,60], [262,60]],
    texts: [{ x: 38, y: 49, text: 'in', size: 12 }, { x: 165, y: 49, text: 'sw', size: 12 }, { x: 300, y: 49, text: 'out / Vout', size: 12 }, { x: 105, y: 139, text: 'pwm', size: 12 }]
});
// Flyback power stage. The two returns are separate.
S.flybackPowerStage = (host, title = 'Flyback power stage. The winding dots are at opposite ends, so D1 blocks while Q1 conducts and conducts when Q1 turns off.') => show(host, {
    width: 372, height: 300,
    title,
    parts: [
        { key: 'vsource', x: 25, y: 130, label: 'Vin', labelPos: 'right', labelDy: 9, labelDx: -3 },
        { key: 'inductor', x: 145, y: 95, rotate: 90, label: 'Lp', labelPos: 'left', labelDy: 9, labelDx: 8 },
        { key: 'nmos', x: 130, y: 190, label: 'Q1', labelPos: 'right', labelDy: 9 },
        { key: 'port', x: 75, y: 190, rotate: 180, label: 'Gate drive', labelPos: 'bottom', labelDy: 3, labelDx: -10 },
        { key: 'inductor', x: 191, y: 95, rotate: 270, mirror: true, label: 'Ls', labelPos: 'right', labelDy: 9, labelDx: -8 },
        { key: 'diode', x: 235, y: 50, label: 'D1', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 275, y: 160, rotate: 90, label: 'Cout', labelPos: 'left', labelDy: 9, labelDx: -6 },
        { key: 'resistor', x: 325, y: 160, rotate: 90, label: 'Load', labelPos: 'right', labelDy: 9, labelDx: -9 },
        { key: 'port', x: 325, y: 25, rotate: 270, label: 'Vout', labelPos: 'right', labelDy: 9, labelDx: -6 }
    ],
    outlines: [[[164,72],[166,72],[166,118],[164,118]], [[170,72],[172,72],[172,118],[170,118]]],
    wires: [
        [[25,105],[25,50],[145,50],[145,70]], [[145,120],[145,155]], [[90,190],[105,190]],
        [[25,155],[25,255],[145,255],[145,225]], [[191,70],[191,50],[210,50]], [[260,50],[325,50]],
        [[275,50],[275,135]], [[325,40],[325,135]], [[191,120],[191,255],[325,255],[325,185]],
        [[275,185],[275,255]]
    ],
    dots: [[275,50], [325,50], [275,255]],
    texts: [{ x: 133, y: 80, text: '●', size: 11, color: '#6ee7ff' }, { x: 203, y: 118, text: '●', size: 11, color: '#6ee7ff' }, { x: 168, y: 138, text: 'Core', size: 12 }, { x: 85, y: 274, text: 'PRI−', size: 12 }, { x: 235, y: 274, text: 'SEC−', size: 12 }]
});
// Buck LED driver with a sense resistor under the string.
S.buckLedTemplate = (host, title = 'Buck LED driver. While Q1 is off, L1 keeps current flowing through the LED string, Rsense and Dfreewheel.') => show(host, {
    width: 372, height: 325,
    title,
    parts: [
        { key: 'vsource', x: 25, y: 150, label: 'Vin', labelPos: 'right', labelDy: 9, labelDx: -3 },
        { key: 'ground', x: 25, y: 305 },
        { key: 'pmos', x: 140, y: 95, rotate: 180, mirror: true, label: 'Q1', labelPos: 'right', labelDy: 9 },
        { key: 'port', x: 85, y: 95, rotate: 180, label: 'Gate drive', labelPos: 'top', labelDy: 12, labelDx: -8 },
        { key: 'diode', x: 155, y: 215, rotate: 270, label: 'Dfreewheel', labelPos: 'left', labelDy: 9 },
        { key: 'ground', x: 155, y: 305 },
        { key: 'inductor', x: 205, y: 150, label: 'L1', labelPos: 'top', labelDy: 14 },
        { key: 'led', x: 255, y: 190, rotate: 270, mirror: true, label: 'LED string', labelPos: 'right', labelDy: 9 },
        { key: 'resistor', x: 255, y: 250, rotate: 90, label: 'Rsense', labelPos: 'left', labelDy: 9, labelDx: 9 },
        { key: 'ground', x: 255, y: 305 },
        { key: 'port', x: 330, y: 220, label: 'Sense +', labelPos: 'bottom', labelDy: -1, labelDx: -4 },
        { key: 'port', x: 330, y: 280, label: 'Sense −', labelPos: 'bottom', labelDy: -1, labelDx: -4 }
    ],
    wires: [
        [[25,125],[25,45],[155,45],[155,60]], [[25,175],[25,295]], [[100,95],[115,95]], [[155,130],[155,190]],
        [[155,240],[155,295]], [[155,150],[180,150]], [[230,150],[255,150],[255,165]], [[255,215],[255,225]],
        [[255,220],[315,220]], [[255,275],[255,295]], [[255,280],[315,280]]
    ],
    dots: [[155,150], [255,220], [255,280]],
    texts: [{ x: 147, y: 154, text: 'SW', size: 12, anchor: 'end' }]
});
// Type III compensator, SLVA662 Fig. 7: Zi = R1 || (R3 + 1/sC2), Zf = (R2 + 1/sC1) || 1/sC3.
S.typeThreeTemplate = (host, title = 'Type III error amplifier. R1 has R3 and C2 in series across it. The feedback is R2 in series with C1, and C3 across both. R4 runs from the inverting input to ground.') => show(host, {
    width: 340, height: 290,
    title,
    parts: [
        { key: 'port', x: 18, y: 165, rotate: 180, label: 'Vo', labelPos: 'bottom', labelDy: 0 },
        { key: 'resistor', x: 105, y: 165, label: 'R1', labelPos: 'top', labelDy: 11 },
        { key: 'resistor', x: 77, y: 115, label: 'R3', labelPos: 'top', labelDy: 10 },
        { key: 'capacitor', x: 133, y: 115, label: 'C2', labelPos: 'top', labelDy: 14 },
        { key: 'opamp', x: 225, y: 175, label: 'EA', labelPos: 'bottom' },
        { key: 'port', x: 180, y: 235, rotate: 90, label: 'Vref', labelPos: 'right' },
        { key: 'port', x: 318, y: 175, label: 'Ve', labelPos: 'top', labelDy: 10 },
        { key: 'resistor', x: 200, y: 90, label: 'R2', labelPos: 'top', labelDy: 10 },
        { key: 'capacitor', x: 255, y: 90, label: 'C1', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 228, y: 40, label: 'C3', labelPos: 'top', labelDy: 12 },
        { key: 'resistor', x: 145, y: 220, rotate: 90, label: 'R4', labelPos: 'left' },
        { key: 'ground', x: 145, y: 265 }
    ],
    wires: [
        [[33,165],[80,165]], [[130,165],[190,165]], [[45,165],[45,115],[52,115]], [[102,115],[108,115]],
        [[158,115],[168,115]], [[168,165],[168,40],[203,40]], [[168,90],[175,90]], [[225,90],[230,90]],
        [[280,90],[285,90]], [[253,40],[285,40],[285,175]], [[190,185],[180,185],[180,220]], [[260,175],[303,175]],
        [[145,165],[145,195]], [[145,245],[145,255]]
    ],
    dots: [[45,165], [145,165], [168,165], [168,115], [168,90], [285,90], [285,175]]
});
// Single-cell protection with two back-to-back MOSFETs in the negative lead.
S.batteryProtectionTemplate = (host, title = 'Single-cell battery protection. Q1 and Q2 sit in the negative lead with their drains joined and their body diodes facing each other. DOUT drives Q1, the discharge FET. COUT drives Q2, the charge FET.') => show(host, {
    width: 368, height: 385,
    title,
    parts: [
        { key: 'battery', x: 30, y: 235, label: 'Cell', labelPos: 'right', labelDx: 2, labelDy: 14 },
        { key: 'resistor', x: 100, y: 78, rotate: 90, label: 'R1', value: '330 Ω', labelPos: 'left' },
        { key: 'capacitor', x: 100, y: 148, rotate: 90, label: 'C1', value: '0.1 µF', labelPos: 'left', labelDx: -4 },
        { key: 'resistor', x: 325, y: 230, rotate: 90, label: 'R2', value: '2.2 kΩ', labelPos: 'left' },
        { key: 'nmos', x: 165, y: 290, rotate: 90, label: 'Q1', labelPos: 'left' },
        { key: 'nmos', x: 245, y: 290, rotate: 270, mirror: true, label: 'Q2', labelPos: 'right' },
        { key: 'diode', x: 165, y: 345 },
        { key: 'diode', x: 245, y: 345, rotate: 180 },
        { key: 'port', x: 352, y: 40, label: 'P+', labelPos: 'top', labelDy: 10 },
        { key: 'port', x: 352, y: 305, label: 'P−', labelPos: 'top', labelDy: 10 }
    ],
    blocks: [
        { x: 210, y: 152, w: 130, h: 126 }
    ],
    wires: [
        [[30,210],[30,40],[337,40]], [[100,40],[100,53]], [[100,103],[100,123]], [[100,113],[145,113]],
        [[100,173],[100,305]], [[100,183],[145,183]], [[30,260],[30,305],[130,305]], [[165,215],[165,265]],
        [[245,215],[245,265]], [[200,305],[210,305]], [[280,305],[337,305]], [[275,113],[325,113],[325,205]],
        [[325,255],[325,305]], [[130,305],[130,345],[140,345]], [[205,305],[205,345]], [[190,345],[220,345]],
        [[280,305],[280,345],[270,345]]
    ],
    dots: [[100,40], [100,113], [100,183], [100,305], [130,305], [205,305], [205,345], [280,305], [325,305]],
    texts: [{ x: 210, y: 150, text: 'BQ2970', size: 12, weight: 'bold' }, { x: 150, y: 117, text: 'BAT', size: 12, anchor: 'start' }, { x: 150, y: 187, text: 'VSS', size: 12, anchor: 'start' }, { x: 270, y: 117, text: 'V−', size: 12, anchor: 'end' }, { x: 166, y: 209, text: 'DOUT', size: 12 }, { x: 245, y: 209, text: 'COUT', size: 12 }, { x: 30, y: 32, text: 'B+', size: 12 }, { x: 30, y: 322, text: 'B−', size: 12 }, { x: 156, y: 374, text: 'Discharge FET', size: 12 }, { x: 256, y: 374, text: 'Charge FET', size: 12 }]
});
// The three capacitances of a MOSFET, drawn outside it.
S.mosCapTemplate = (host, title = 'The three capacitances of a MOSFET, drawn outside M1. Cgd joins gate and drain, Cgs joins gate and source, Cds joins drain and source.') => show(host, {
    width: 372, height: 300,
    title,
    parts: [
        { key: 'nmos', x: 185, y: 150, label: 'M1', labelPos: 'right', labelDy: 9 },
        { key: 'port', x: 25, y: 150, rotate: 180, label: 'G', labelPos: 'top', labelDy: 12 },
        { key: 'port', x: 345, y: 50, label: 'D', labelPos: 'top', labelDy: 12 },
        { key: 'port', x: 345, y: 250, label: 'S', labelPos: 'top', labelDy: 12 },
        { key: 'capacitor', x: 130, y: 50, label: 'Cgd', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 145, y: 250, label: 'Cgs', labelPos: 'top', labelDy: 14 },
        { key: 'capacitor', x: 275, y: 150, rotate: 90, label: 'Cds', labelPos: 'right', labelDy: 9, labelDx: 6 }
    ],
    wires: [
        [[40,150],[160,150]], [[75,150],[75,50],[105,50]], [[155,50],[330,50]], [[200,50],[200,115]],
        [[100,150],[100,250],[120,250]], [[170,250],[330,250]], [[200,185],[200,250]], [[275,50],[275,125]],
        [[275,175],[275,250]]
    ],
    dots: [[75,150], [100,150], [200,50], [275,50], [200,250], [275,250]]
});
// Hybrid-pi model of a bipolar transistor.
S.hybridPiTemplate = (host, title = 'Hybrid-pi model of a transistor. The voltage vπ across rπ controls the current gm·vπ, which flows from C to E. ro sits beside it.') => show(host, {
    width: 372, height: 195,
    title,
    parts: [
        { key: 'port', x: 22, y: 50, rotate: 180, label: 'B', labelPos: 'top', labelDy: 10 },
        { key: 'resistor', x: 100, y: 100, rotate: 90, label: 'rπ', labelPos: 'right' },
        { key: 'vccs', x: 195, y: 100, rotate: 180, label: 'gm·vπ', labelPos: 'right' },
        { key: 'resistor', x: 290, y: 100, rotate: 90, label: 'ro', labelPos: 'right' },
        { key: 'port', x: 350, y: 50, label: 'C', labelPos: 'top', labelDy: 10 },
        { key: 'port', x: 350, y: 160, label: 'E', labelPos: 'top', labelDy: 10 }
    ],
    wires: [
        [[37,50],[100,50],[100,75]], [[195,75],[195,50],[335,50]], [[290,50],[290,75]],
        [[100,125],[100,160],[335,160]], [[195,125],[195,160]], [[290,125],[290,160]]
    ],
    dots: [[290,50], [195,160], [290,160]],
    texts: [{ x: 76, y: 86, text: '+', size: 12 }, { x: 76, y: 105, text: 'vπ', size: 12 }, { x: 76, y: 124, text: '−', size: 12 }]
});
// VBE multiplier.
S.vbeMultiplierTemplate = (host, title = 'VBE multiplier. R1 runs from collector to base. R2 runs from base to emitter. The bias voltage appears from collector to emitter.') => show(host, {
    width: 320, height: 250,
    title,
    parts: [
        { key: 'npn', x: 185, y: 125, label: 'Qbias', labelPos: 'right' },
        { key: 'resistor', x: 100, y: 80, rotate: 90, label: 'R1', labelPos: 'left' },
        { key: 'resistor', x: 100, y: 170, rotate: 90, label: 'R2', labelPos: 'left' },
        { key: 'port', x: 285, y: 35, label: 'Vbias +', labelPos: 'top', labelDy: 10 },
        { key: 'port', x: 285, y: 215, label: 'Vbias −', labelPos: 'top', labelDy: 10 }
    ],
    wires: [
        [[100,55],[100,35],[270,35]], [[200,35],[200,90]], [[100,105],[100,145]], [[100,125],[160,125]],
        [[200,160],[200,215]], [[100,195],[100,215],[270,215]]
    ],
    dots: [[200,35], [100,125], [200,215]]
});
// Fully differential amplifier ahead of an ADC.
S.fdaAdcTemplate = (host, title = 'Fully differential amplifier driving an ADC. Vin enters through Rg1. Rg2 goes to ground. Rf1 runs from OUT− to IN+ and Rf2 from OUT+ to IN−. Rs1, Rs2 and Cdiff sit between the amplifier and the ADC.') => show(host, {
    width: 368, height: 290,
    title,
    parts: [
        { key: 'port', x: 16, y: 118, rotate: 180, label: 'Vin', labelPos: 'top', labelDy: 10, labelDx: 2 },
        { key: 'resistor', x: 60, y: 118, label: 'Rg1', labelPos: 'top' },
        { key: 'resistor', x: 60, y: 172, label: 'Rg2', labelPos: 'bottom' },
        { key: 'ground', x: 28, y: 208 },
        { key: 'port', x: 80, y: 145, rotate: 180, label: 'VOCM', labelPos: 'left', labelDx: 2 },
        { key: 'fda', x: 150, y: 145, rotate: 180, mirror: true, label: 'FDA', labelPos: 'none' },
        { key: 'resistor', x: 150, y: 60, label: 'Rf1', labelPos: 'top', labelDy: 10 },
        { key: 'resistor', x: 150, y: 230, label: 'Rf2', labelPos: 'bottom' },
        { key: 'resistor', x: 246, y: 100, label: 'Rs1', labelPos: 'top', labelDy: 10 },
        { key: 'resistor', x: 246, y: 190, label: 'Rs2', labelPos: 'bottom' },
        { key: 'capacitor', x: 290, y: 145, rotate: 90, label: 'Cdiff', labelPos: 'left', labelDx: -8, labelDy: 5 }
    ],
    blocks: [
        { x: 339, y: 145, w: 50, h: 130 }
    ],
    wires: [
        [[31,118],[35,118]], [[85,118],[105,118]], [[35,172],[28,172],[28,198]], [[85,172],[105,172]],
        [[95,145],[105,145]], [[96,118],[96,60],[125,60]], [[175,60],[212,60],[212,129],[202,129]],
        [[96,172],[96,230],[125,230]], [[175,230],[212,230],[212,161],[202,161]], [[212,100],[221,100]],
        [[212,190],[221,190]], [[271,100],[314,100]], [[271,190],[314,190]], [[290,100],[290,120]],
        [[290,170],[290,190]]
    ],
    dots: [[96,118], [96,172], [212,100], [212,190], [290,100], [290,190]],
    texts: [{ x: 166, y: 100, text: 'FDA', size: 12, weight: 'bold' }, { x: 339, y: 149, text: 'ADC', size: 12, weight: 'bold' }, { x: 319, y: 104, text: 'AIN−', size: 12, anchor: 'start' }, { x: 319, y: 194, text: 'AIN+', size: 12, anchor: 'start' }]
});
// Two clamp diodes ahead of an input.
S.esdClampTemplate = (host, title = 'Rail clamp. Dupper conducts from the signal to the clamp rail. Dlower conducts from ground to the signal. Both sit ahead of the protected IC.') => show(host, {
    width: 350, height: 240,
    title,
    parts: [
        { key: 'vcc', x: 130, y: 28, label: 'Clamp rail', labelPos: 'right' },
        { key: 'diode', x: 130, y: 75, rotate: 270, label: 'Dupper', labelPos: 'right' },
        { key: 'diode', x: 130, y: 165, rotate: 270, label: 'Dlower', labelPos: 'right' },
        { key: 'port', x: 22, y: 120, rotate: 180, label: 'Signal in', labelPos: 'top', labelDy: 10, labelDx: 16 },
        { key: 'ground', x: 130, y: 212 },
        { key: 'ground', x: 292, y: 212 }
    ],
    blocks: [
        { x: 292, y: 120, w: 92, h: 70 }
    ],
    wires: [
        [[130,38],[130,50]], [[37,120],[246,120]], [[130,100],[130,140]], [[130,190],[130,202]],
        [[292,155],[292,202]]
    ],
    dots: [[130,120]],
    texts: [{ x: 292, y: 116, text: 'Protected', size: 12, weight: 'bold' }, { x: 292, y: 132, text: 'IC', size: 12, weight: 'bold' }]
});
// Fuse, reverse-polarity diode, TVS and filter ahead of a regulator.
S.inputProtectionTemplate = (host, title = 'Power input protection. A fuse, a reverse-polarity diode and Lfilter are in series with the supply. The TVS and Cin run to ground ahead of the regulator.') => show(host, {
    width: 372, height: 215,
    title,
    parts: [
        { key: 'vsource', x: 22, y: 130, label: 'Vin', labelPos: 'right' },
        { key: 'fuse', x: 65, y: 60, label: 'Fuse', labelPos: 'top', labelDy: 10 },
        { key: 'diode', x: 119, y: 60, label: 'Dreverse', labelPos: 'top', labelDy: 10 },
        { key: 'tvs', x: 155, y: 130, rotate: 90, label: 'TVS', labelPos: 'right' },
        { key: 'inductor', x: 192, y: 60, label: 'Lfilter', labelPos: 'top', labelDy: 10 },
        { key: 'capacitor', x: 230, y: 130, rotate: 90, label: 'Cin', labelPos: 'right', labelDx: 8 },
        { key: 'port', x: 354, y: 60, label: 'out', labelPos: 'top', labelDy: 10 },
        { key: 'ground', x: 22, y: 190 },
        { key: 'ground', x: 155, y: 190 },
        { key: 'ground', x: 230, y: 190 },
        { key: 'ground', x: 298, y: 190 }
    ],
    blocks: [
        { x: 298, y: 75, w: 72, h: 60, label: 'Regulator' }
    ],
    wires: [
        [[22,105],[22,60],[40,60]], [[90,60],[94,60]], [[144,60],[167,60]], [[217,60],[262,60]],
        [[334,60],[339,60]], [[155,60],[155,105]], [[230,60],[230,105]], [[22,155],[22,180]],
        [[155,155],[155,180]], [[230,155],[230,180]], [[298,105],[298,180]]
    ],
    dots: [[155,60], [230,60]]
});
// Voltage reference with its two capacitors.
S.referenceTemplate = (host, title = 'Voltage reference REF5025. Cin sits from its input to ground. Cout sits from its 2.5 V output to ground.') => show(host, {
    width: 360, height: 205,
    title,
    parts: [
        { key: 'port', x: 25, y: 65, rotate: 180, label: 'Vsupply', labelPos: 'top', labelDy: 10, labelDx: 8 },
        { key: 'capacitor', x: 80, y: 120, rotate: 90, label: 'Cin', labelPos: 'left', labelDx: -8 },
        { key: 'capacitor', x: 285, y: 120, rotate: 90, label: 'Cout', labelPos: 'right', labelDx: 8 },
        { key: 'port', x: 337, y: 65, label: '2.5 V', labelPos: 'top', labelDy: 10, labelDx: -2 },
        { key: 'ground', x: 80, y: 180 },
        { key: 'ground', x: 182, y: 180 },
        { key: 'ground', x: 285, y: 180 }
    ],
    blocks: [
        { x: 182, y: 85, w: 124, h: 90 }
    ],
    wires: [
        [[40,65],[120,65]], [[244,65],[322,65]], [[80,65],[80,95]], [[285,65],[285,95]], [[80,145],[80,170]],
        [[182,130],[182,170]], [[285,145],[285,170]]
    ],
    dots: [[80,65], [285,65]],
    texts: [{ x: 182, y: 97, text: 'REF5025', size: 12, weight: 'bold' }, { x: 125, y: 69, text: 'VIN', size: 12, anchor: 'start' }, { x: 239, y: 69, text: 'VOUT', size: 12, anchor: 'end' }, { x: 182, y: 125, text: 'GND', size: 12 }]
});
// Unity-gain Sallen-Key low-pass with equal values.
S.sallenKeyLowpass = (host, title = 'Unity-gain Sallen-Key low-pass. R1 and R2 are equal and in series. C1 returns from their junction to the output. C2, equal to C1, runs from the plus input to ground.') => show(host, {
    width: 340, height: 245,
    title,
    parts: [
        { key: 'port', x: 22, y: 136, rotate: 180, label: 'Vin', labelPos: 'top', labelDy: 10 },
        { key: 'resistor', x: 70, y: 136, label: 'R1', value: 'R', labelPos: 'top', labelDy: -3 },
        { key: 'resistor', x: 148, y: 136, label: 'R2', value: 'R', labelPos: 'top', labelDy: -3 },
        { key: 'capacitor', x: 195, y: 50, label: 'C1', value: 'C', labelPos: 'top' },
        { key: 'capacitor', x: 186, y: 180, rotate: 90, label: 'C2', value: 'C', labelPos: 'left', labelDx: -8 },
        { key: 'opamp', x: 242, y: 126, label: 'U1', labelPos: 'bottom' },
        { key: 'port', x: 322, y: 126, label: 'Vout', labelPos: 'top', labelDy: 10 },
        { key: 'ground', x: 186, y: 225 }
    ],
    wires: [
        [[37,136],[45,136]], [[95,136],[123,136]], [[173,136],[207,136]], [[109,136],[109,50],[170,50]],
        [[220,50],[300,50],[300,126]], [[186,136],[186,155]], [[186,205],[186,215]],
        [[207,116],[207,84],[283,84],[283,126]], [[277,126],[307,126]]
    ],
    dots: [[109,136], [186,136], [283,126], [300,126]]
});
// Differential pair with a fixed tail current. ic1, ic2: the two collector currents as text.
S.steeringPair = (host, ic1, ic2) => show(host, {
    width: 340, height: 330,
    title: 'Differential pair with a fixed tail current. V1 minus V2 decides how Itail divides between Q1 and Q2.',
    parts: [
        { key: 'vcc', x: 170, y: 20, label: '+Vs', labelPos: 'right' },
        { key: 'resistor', x: 120, y: 75, rotate: 90, label: 'Rc1', labelPos: 'left' },
        { key: 'resistor', x: 220, y: 75, rotate: 90, label: 'Rc2', labelPos: 'right' },
        { key: 'npn', x: 105, y: 175, label: 'Q1', labelPos: 'right' },
        { key: 'npn', x: 235, y: 175, mirror: true, label: 'Q2', labelPos: 'left' },
        { key: 'port', x: 45, y: 175, rotate: 180, label: 'V1', labelPos: 'top', labelDy: 10 },
        { key: 'port', x: 295, y: 175, label: 'V2', labelPos: 'top', labelDy: 10 },
        { key: 'isource', x: 170, y: 260, rotate: 180, label: 'Itail', labelPos: 'right' },
        { key: 'vee', x: 170, y: 305, label: '−Vs', labelPos: 'right' }
    ],
    wires: [
        [[170,30],[170,40]], [[120,50],[120,40],[220,40],[220,50]], [[120,100],[120,140]], [[220,100],[220,140]],
        [[60,175],[80,175]], [[260,175],[280,175]], [[120,210],[120,225],[220,225],[220,210]],
        [[170,225],[170,235]], [[170,285],[170,295]]
    ],
    dots: [[170,40], [170,225]],
    arrows: [{ x: 120, y: 120, dir: 'S' }, { x: 220, y: 120, dir: 'S' }],
    texts: [{ x: 108, y: 124, text: 'Ic1 = ' + ic1, size: 12, anchor: 'end' }, { x: 232, y: 124, text: 'Ic2 = ' + ic2, size: 12, anchor: 'start' }]
});
// L network between Rs and RL. low: the series part is an inductor. shuntAtSource: the side the shunt is on. bypass: no network.
S.matchNetwork = (host, { low, shuntAtSource, bypass }) => {
    const x = shuntAtSource ? 135 : 220, side = shuntAtSource ? 'right' : 'left', dir = shuntAtSource ? 1 : -1;
    show(host, {
        width: 320, height: 195,
        title: bypass ? 'Source Vs and Rs wired straight to the load RL. No matching network is needed.'
            : `L network between Rs and RL. The series part is ${low ? 'an inductor' : 'a capacitor'}. The shunt ${low ? 'capacitor' : 'inductor'} is on the ${shuntAtSource ? 'source' : 'load'} side.`,
        parts: [
            { key: 'acsource', x: 35, y: 130, label: 'Vs', labelPos: 'right' }, { key: 'ground', x: 35, y: 175 },
            { key: 'resistor', x: 90, y: 50, label: 'Rs', labelPos: 'top', labelDy: 10 },
            { key: 'resistor', x: 280, y: 130, rotate: 90, label: 'RL', labelPos: 'right' }, { key: 'ground', x: 280, y: 175 },
            ...(bypass ? [] : [
                low ? { key: 'inductor', x: 175, y: 50, label: 'L', labelPos: 'top', labelDy: 7 }
                    : { key: 'capacitor', x: 175, y: 50, label: 'C', labelPos: 'top', labelDy: 14 },
                low ? { key: 'capacitor', x, y: 130, rotate: 90, label: 'C', labelPos: side, labelDx: 8 * dir }
                    : { key: 'inductor', x, y: 130, rotate: 90, label: 'L', labelPos: side, labelDx: shuntAtSource ? -2 : 2 },
                { key: 'ground', x, y: 175 }
            ])
        ],
        wires: [
            [[35,105],[35,50],[65,50]], [[35,155],[35,165]], [[280,155],[280,165]],
            ...(bypass ? [[[115,50],[280,50],[280,105]]]
                : [[[115,50],[150,50]], [[200,50],[280,50],[280,105]], [[x,50],[x,105]], [[x,155],[x,165]]])
        ],
        dots: bypass ? [] : [[x,50]]
    });
};
// The motor controller as signal blocks.
S.focFlowTemplate=function(host){
 host.innerHTML = ComponentModels.diagram({
     width: 350, height: 262,
     title: 'Field-oriented current control. The phase currents become id and iq through the Clarke and Park transforms. A PI controller compares them with their references. The inverse Park transform and space-vector modulation produce the inverter commands.',
     parts: [
         { key: 'port', x: 59, y: 27, rotate: 270, label: 'id*, iq*', labelPos: 'right' },
         { key: 'port', x: 298, y: 27, rotate: 270, label: 'To inverter', labelPos: 'left' },
         { key: 'port', x: 302, y: 220, label: 'ia, ib, ic', labelPos: 'top', labelDy: 10 },
         { key: 'port', x: 244, y: 150, labelPos: 'right' }
     ],
     blocks: [
         { x: 59, y: 85, w: 74, h: 40, label: 'Current PI', sub: 'd and q' },
         { x: 183, y: 85, w: 78, h: 40, label: 'Inverse Park' },
         { x: 298, y: 85, w: 60, h: 40, label: 'SVPWM' },
         { x: 183, y: 220, w: 94, h: 44, label: 'Clarke + Park' }
     ],
     wires: [
         [[59,42],[59,65]], [[96,85],[144,85]], [[222,85],[268,85]], [[298,65],[298,42]], [[287,220],[230,220]],
         [[136,220],[59,220],[59,105]], [[229,150],[183,150]], [[183,150],[183,105]], [[183,150],[183,198]]
     ],
     dots: [[183,150]],
     arrows: [{ x: 59, y: 59, dir: 'S' }, { x: 138, y: 85, dir: 'E' }, { x: 262, y: 85, dir: 'E' }, { x: 298, y: 48, dir: 'N' }, { x: 236, y: 220, dir: 'W' }, { x: 59, y: 111, dir: 'N' }, { x: 183, y: 111, dir: 'N' }, { x: 183, y: 192, dir: 'S' }],
     texts: [{ x: 120, y: 76, text: 'vd, vq', size: 11 }, { x: 245, y: 76, text: 'vα, vβ', size: 11 }, { x: 73, y: 122, text: '−', size: 14, weight: 'bold' }, { x: 47, y: 58, text: '+', size: 14, weight: 'bold' }, { x: 98, y: 239, text: 'id, iq', size: 11 }, { x: 259, y: 147, text: 'rotor angle θe', size: 11, anchor: 'start' }, { x: 259, y: 161, text: '(electrical)', size: 11, anchor: 'start' }]
 });
};
// With yPowers the curves give powers of ten, and the vertical axis shows the values themselves.
AD.circuitPlot=function(canvas,{xMin,xMax,yMin,yMax,xLabel='',yLabel='',log=false,yPowers=false,curves=[]}){
 const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,left=85,right=W-35,top=W<760?Math.max(55,curves.length*20+10):55,bottom=H-(W<540?76:65),pw=right-left,ph=bottom-top;
 c.clearRect(0,0,W,H);c.font='15px system-ui';c.lineWidth=1;
 const xx=x=>left+pw*(log?Math.log(x/xMin)/Math.log(xMax/xMin):(x-xMin)/(xMax-xMin));
 const yy=y=>bottom-ph*(y-yMin)/(yMax-yMin);
 const xName=AD.axisScale(xMin,xMax,'',log).label,yName=yPowers?v=>AD.axisScale(1,10,'',true).label(10**v):AD.axisScale(yMin,yMax,'').label;
 c.strokeStyle='#283645';c.fillStyle='#a8b9c9';c.textAlign='right';
 for(const y of AD.axisTicks(yMin,yMax,yPowers?yMax-yMin:6)){c.beginPath();c.moveTo(left,yy(y));c.lineTo(right,yy(y));c.stroke();c.fillText(yName(y),left-12,yy(y)+5);}
 c.textAlign='center';
 AD.axisTicks(xMin,xMax,6,log).forEach((x,i)=>{c.beginPath();c.moveTo(xx(x),top);c.lineTo(xx(x),bottom);c.stroke();c.fillText(xName(x),xx(x),bottom+20+(W<540 && i%2?17:0));});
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
        text(160,237,balanced?'Center feed · matched returns':'Offset feed · shared return',{bold:true}));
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
    register('invert',"8-10 18-4 25-1 28-3",'invert','Inverting gain','Track the polarity of the first peak as you change the resistor ratio.',
        'The output is −Rf/Rin times the input with an illustrative ±5 V swing limit. Assume negligible input current and adequate bandwidth.',
        [op,amp],voltage,(a,b)=>sinusoid(-a,b,5));
    register('tia',"2-1 17-7 17-12",'tia','Current to voltage','Keep peak current fixed and increase Rf. What happens to the output at the positive peak of the input current?',
        'Positive current enters the summing node. Vo = −I × Rf for an ideal amplifier with a virtual ground. Capacitance at the input and swing limits are omitted.',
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
    register('edge',"6-13 6-14 7-7 7-12 9-8 10-1 10-6 11-11 12-12 19-4 19-7 20-2 20-3 20-8 20-10 24-11 24-13 25-23",'lp','Edge speed under load','Double the load capacitance and compare the rising edges.',
        'A 3.3 V step drives a lumped RC load. One time constant is R × C and the 10–90% interval is about 2.20 time constants. Distributed lines need a reflection model.',
        [['Driver R (Ω)',10,200,5,50],['Load C (pF)',10,500,10,100]],voltage,
        (a,b)=>timed(t=>[3.3*step(t),3.3*(1-Math.exp(-Math.max(t-0.1,0)*100000/(a*b)))],'0 to 100 ns'));
    register('pull',"7-8 12-4 19-3 19-10 19-11 20-1 20-7 20-11",'pull','Open-drain release','Reduce the pull-up resistance and watch the bus recharge.',
        'The switch opens once and stays open. Rp charges a lumped bus capacitance toward 3.3 V. A stronger pull-up also demands more sink current in the low state.',
        [['Pull-up (kΩ)',1,10,0.5,4.5],['Bus C (pF)',20,400,10,100]],['Released','0 or 1','Bus','V'],
        (a,b)=>timed(t=>[step(t),3.3*(1-Math.exp(-Math.max(t-0.1,0)*4000/(a*b)))],'0 to 4 µs'));
    register('rise',"9-4 13-12 14-8 14-10 18-8 19-9 23-1 24-3 25-18 26-3",'lp','Charging toward a threshold','Find when the output first reaches 63% of its final value.',
        'A 1 V step charges an initially empty capacitor through R. This is the unloaded RC timing element. An active current limiter gives a different ramp.',
        [resistor,cap],voltage,(a,b)=>timed(t=>[step(t),1-Math.exp(-Math.max(t-0.1,0)*100/(a*b))],'0 to 100 µs'));
    register('decay',"14-12 23-2",'decay','Rail discharge','Watch how a larger R extends the discharge time.',
        'A 5 V capacitor with the supply removed discharges only through R. The comparison trace shows the initial level.',
        [resistor,cap],['Initial','V','Remaining','V'],(a,b)=>timed(t=>[5,5*Math.exp(-t*100/(a*b))],'0 to 100 µs'));
    for(const fet of [false,true])register(fet?'cs':'ce',fet?"6-1 6-3 6-8 6-23 12-3":"5-2 5-6 5-13 5-16 5-24 5-27 5-30 5-38 7-1 12-1 12-11",fet?'cs':'ce',fet?'Common-source gain':'Common-emitter gain',
        'Increase the load resistance. Look for the polarity reversal.',
        'Local model at a valid DC bias point. '+(fet?'The load is Rd. VDD is the supply voltage.':'The load is Rc. VCC is the supply voltage.')+' The small output change is −gm × load × input change. Input is 1 mV peak. Ignore output resistance, capacitance and clipping.',
        [gm,load],['Input change','mV','Output change','mV'],(a,b)=>sinusoid(-a*b,1,1e6));
    for(const [id,ids] of [['cb',"5-8"],['cg',"6-5"]]) register(id,ids,id,id==='cg'?'Common-gate gain':'Common-base gain',
        id==='cg'?'Compare the first peaks. In a common-source stage the output would start downward.':'Compare the first peaks. In a common-emitter stage the output would start downward.',
        id==='cg'?'Small-signal model with the gate at AC ground. A 1 mV signal at the source sees a gain near +gm × load. Ignore body effect and output resistance.':'Small-signal model with the base at AC ground. A 1 mV signal at the emitter sees a gain near +gm × load. Ignore output resistance.',
        [gm,load],['Input change','mV','Output change','mV'],(a,b)=>sinusoid(a*b,1,1e6));
    register('bjt',"5-9 5-26",'bjt','Base drive and saturation','Lower Rb until the low level stops falling.',
        'Illustrative switch model with a 5 V supply, 1 kΩ load, 0.7 V base drop and 0.2 V saturation floor. Actual switching requires device data and stored-charge timing.',
        [['Rb (kΩ)',10,150,5,80],['Forward β',20,100,5,60]],['Drive','V','Collector','V'],
        (a,b)=>timed(t=>[5*pulse(t),Math.max(0.2,5-pulse(t)*4.3*b/a)]));
    register('sw',"6-11 6-12 6-17 6-19 6-24 6-25 7-6 7-11",'cs','Switch voltage drop','Compare the drain low level for two on-resistances.',
        'Use Rd = 1 Ω and a 5 V supply. A high gate command inserts the selected on-resistance. This ideal pulse model omits transitions, inductance and heating.',
        [['On resistance (mΩ)',10,300,10,100],power],['Gate','V','Drain','V'],
        (a,b)=>timed(t=>{const on=pulse(t,b/100);return [5*on,on?5*a/(1000+a):5];}));
    for(const fet of [false,true])register(fet?'mf':'follower',fet?"6-4":"5-7",fet?'mf':'follower','Follower loading',
        'Try a heavier load. See how closely the output follows the input.',
        'At a fixed operating point, gain is approximately gm × RL / (1 + gm × RL). Ignore '+(fet?'body effect':'the base current')+', output resistance and clipping. Only the AC component is plotted.',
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
    // Each pair bounds the full two-control sweep, including the startup traces.
    // Signed pairs share zero. The temperature example keeps its DC operating point.
    const symmetric=peak=>[-peak,peak], positive=peak=>[0,peak];
    const fixedScales={
        gain:[symmetric(2),symmetric(5)], invert:[symmetric(2),symmetric(5)],
        tia:[symmetric(60),symmetric(3000)], // 60 µA × 50 kΩ
        diode:[symmetric(5),positive(5)], peak:[symmetric(5),positive(5)],
        hold:[symmetric(2),symmetric(2)], compare:[symmetric(1),positive(5)],
        lp:[symmetric(1),symmetric(1)], hp:[symmetric(1),symmetric(1)],
        edge:[positive(3.3),positive(3.3)], pull:[positive(1),positive(3.3)],
        rise:[positive(1),positive(1)], decay:[positive(5),positive(5)],
        bjt:[positive(5),positive(5)], sw:[positive(5),positive(5)],
        sense:[positive(100),positive(25000)], // 100 mA × 250 Ω
        ring:[positive(2),positive(2)], // A passive second order step peaks below twice the final value.
        droop:[positive(200),[-400,0]], // 200 mA × 10 µs / 5 µF
        clip:[symmetric(5),symmetric(5)], divider:[symmetric(1),symmetric(1)],
        diff:[symmetric(180),symmetric(1000)], mirror:[positive(5),positive(5)],
        pair:[symmetric(5),symmetric(5)], quant:[positive(1),positive(1)],
        pwm:[positive(1),positive(3.3)], led:[positive(5),positive(20)],
        delay:[positive(1),symmetric(1)], bridge:[symmetric(5),symmetric(65)],
        log:[positive(2),[-600,-200]], window:[positive(3),positive(3.3)],
        band:[[-20,70],[900,1600]]
    };
    for(const key of ['ce','cs','cb','cg'])fixedScales[key]=[symmetric(1),symmetric(150)];
    for(const key of ['follower','mf'])fixedScales[key]=[symmetric(10),symmetric(10)];
    function trace(key,a,b,separate=false,auto=false){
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
        const bounds=auto?tracks.map(({points,reference})=>{
            const values=[...points,...reference].map(p=>p[1]);
            const lo=Math.min(...values),hi=Math.max(...values);
            if(lo<0 && hi>0)return symmetric(Math.max(-lo,hi));
            if(hi===lo)return [lo-0.5,hi+0.5];
            return [lo,hi];
        }):fixedScales[key];
        const shared=[Math.min(bounds[0][0],bounds[1][0]),Math.max(bounds[0][1],bounds[1][1])];
        tracks.forEach((tr,i)=>{tr.range=iu===ou&&!separate?shared:bounds[i];});
        if(key==='ring')tracks[1].level=1;
        if(['tia','sense','bridge','ce','cs','cb','cg','droop','ring'].includes(key))tracks[1].extraHeight=74;
        const graph=root.GridArt.scope(m.name+' · '+il+' and '+ol,start.time,tracks);
        const fmt=value=>String(Number(value.toPrecision(4)));
        const min=Math.min(...output),max=Math.max(...output);
        let readout=ol+'   '+fmt(min)+' to '+fmt(max)+' '+ou+'   ·   '+fmt(max-min)+' '+ou+' peak to peak';
        if(key==='ring'){
            const zeta=a/2*Math.sqrt(b*1e-9/1e-4);
            const overshoot=zeta<1?100*Math.exp(-Math.PI*zeta/Math.sqrt(1-zeta*zeta)):0;
            readout+=' · Overshoot '+(overshoot>0&&overshoot<0.01?'<0.01':fmt(overshoot))+'% above 1 V';
        }
        return {svg:graph,output,readout,bounds:tracks.map(t=>t.range)};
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
        card.setAttribute('data-clear-navigation','');
        const [left,right]=fixedScales[key];
        const canZoom=m.units[1]===m.units[3] && left.some((v,i)=>v!==right[i]);
        const canFit=['tia','sense','droop','bridge','log','band','ce','cs','cb','cg','diff','gain','invert'].includes(key);
        let auto=false;
        let separate=['ce','cs','cb','cg','diff'].includes(key);
        card.innerHTML='<div class="lab-header"><span>Signal lab</span></div>'+
            '<h3>'+m.name+'</h3><p>'+m.prompt+'</p>'+
            '<div class="response-pair"><div class="lab-drawing">'+circuit(key)+'</div><div class="ga-figure lab-plot"></div></div>'+
            '<div class="lab-sliders">'+m.inputs.map(([label,min,max,step,value],i)=>
                '<div><label for="response-var-'+i+'">'+label+'</label><output for="response-var-'+i+'"></output>'+
                '<input id="response-var-'+i+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></div>').join('')+'</div>'+
            // The buttons stand under the sliders, so a reader sees what they reset.
            '<div class="lab-header lab-buttons"><div>'+(canFit?'<button class="lab-fit" type="button">Auto fit</button>':'')+(canZoom?'<button class="lab-zoom" type="button"></button>':'')+'<button class="lab-reset" type="button">Reset</button></div></div>'+
            `<p class="lab-result"></p><p class="figure-caption"><span class="lab-scale"></span> Solid traces show the current setting. When a trace changes, its original shape appears in dashed violet. ${m.scope}</p>`;
        const fields=[...card.querySelectorAll('input')],values=card.querySelectorAll('output');
        function refresh(){
            const args=fields.map((field,i)=>{
                values[i].textContent=field.value;
                return Number(field.value);
            });
            const data=trace(key,...args,separate,auto);
            if(canZoom){
                const button=card.querySelector('.lab-zoom');
                button.textContent=separate?'Match scales':'Split scales';
                button.title=separate?'Using separate vertical scales':'Using one vertical scale';
            }
            if(canFit){
                const button=card.querySelector('.lab-fit');
                button.textContent=auto?'Use fixed scale':'Auto fit';
                button.title=auto?'Restore the full slider range':'Magnify small signals by adjusting the axes as you move the sliders';
            }
            card.querySelector('.lab-scale').textContent=auto?'Auto fit adjusts the vertical limits. Time stays fixed.':
                key==='ring'?'Both axes stay fixed. The middle line marks the final value of 1 V.':'Time and vertical limits stay fixed.';
            card.querySelector('.lab-plot').innerHTML=data.svg;
            card.querySelector('.lab-result').textContent=data.readout;
        }
        for(const e of fields)e.addEventListener('input',refresh);
        if(canFit)card.querySelector('.lab-fit').addEventListener('click',()=>{auto=!auto;refresh();});
        if(canZoom)card.querySelector('.lab-zoom').addEventListener('click',()=>{
            separate=!separate;
            refresh();
        });
        card.querySelector('.lab-reset').addEventListener('click',()=>{
            auto=false;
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
        // Words in this attribute become the first line of the lab.
        const lead=first&&first.getAttribute('data-lab-after');
        if(lead)card.querySelector('h3 + p').prepend(lead+' ');
        refresh();
    }
    root.ResponseLabs={examples,pages,circuit,trace,mount};
})(typeof window==='undefined'?globalThis:window);
