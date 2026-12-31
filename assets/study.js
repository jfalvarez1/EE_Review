/* EE Review study desk. The lesson router and study desk use the same
 * curriculum and the same local learning-data store. No account required. */
(()=>{
"use strict";
const host=document.getElementById("workbench");
host.innerHTML=String.raw`<svg width="0" height="0" aria-hidden="true" style="position:absolute;pointer-events:none"><defs>
<linearGradient id="metal" x1="0" y1="0" x2=".34" y2="1"><stop stop-color="#555657" offset="0"/><stop stop-color="#c7e1f9" offset="0.2"/><stop stop-color="#a3a8ab" offset="0.4"/><stop stop-color="#4d5259" offset="0.6"/><stop stop-color="#95b9d6" offset="0.8"/><stop stop-color="#808689" offset="1"/></linearGradient>
<radialGradient id="sblue" cx=".35" cy=".25" r=".8"><stop stop-color="#bcd9f4" offset="0"/><stop stop-color="#a6c5e0" offset="0.3333333333333333"/><stop stop-color="#6994ba" offset="0.6666666666666666"/><stop stop-color="#5379a0" offset="1"/></radialGradient>
<radialGradient id="knurl" cx=".35" cy=".25" r=".8"><stop stop-color="#a8a7a3" offset="0"/><stop stop-color="#64635f" offset="0.3333333333333333"/><stop stop-color="#37332f" offset="0.6666666666666666"/><stop stop-color="#161b21" offset="1"/></radialGradient>
<radialGradient id="ruby" cx=".35" cy=".25" r=".8"><stop stop-color="#ff6855" offset="0"/><stop stop-color="#e42113" offset="0.3333333333333333"/><stop stop-color="#b2130b" offset="0.6666666666666666"/><stop stop-color="#7a110c" offset="1"/></radialGradient>
<g id="jack"><circle cx="0.8" cy="1.7" r="14" fill="#494d4d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="14" fill="url(#metal)" stroke="#525352" stroke-width="1"/><circle cx="0" cy="0" r="11" fill="#342f29" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="9" fill="url(#metal)" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="6" fill="#afc7df" stroke="#1c2024" stroke-width="1"/><circle cx="0" cy="0" r="2.3" fill="#1d1d1b" stroke="#99743b" stroke-width="1"/><path d="M-11 -2h2v4h-2zm20 0h2v4H9z" fill="#c4beb0"/></g>
<g id="encoder"><circle cx="1" cy="2" r="14" fill="#707884" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="14" fill="url(#sblue)" stroke="#657887" stroke-width="1"/><circle r="12.7" fill="none" stroke="#7697b8" stroke-width="2" stroke-dasharray="1.1 1.4"/><circle cx="0" cy="0" r="11.5" fill="url(#sblue)" stroke="#a6c9e1" stroke-width="1"/><path d="M0 -11v5" stroke="#102842" stroke-width="1.5"/></g>
<g id="blackDial"><circle cx="1" cy="2.3" r="12" fill="#534f49" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="11.6" fill="url(#knurl)" stroke="#393732" stroke-width="1"/><circle r="10.7" fill="none" stroke="#bbb3a6" stroke-width="2.3" stroke-dasharray="1.1 1.5"/><circle cx="0" cy="0" r="8" fill="url(#knurl)" stroke="#2a241f" stroke-width="1"/><path d="M0 -8v5" stroke="#a8dafa" stroke-width="2"/></g>
<g id="screw"><circle cx="0.6" cy="1" r="6" fill="#383d43" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="5.4" fill="url(#metal)" stroke="#636464" stroke-width="1"/><path d="M-3.5 -3.5L3.5 3.5" stroke="#3d3c39" stroke-width="1.7"/></g>
<linearGradient id="flex5"><stop stop-color="#030911"/><stop offset=".28" stop-color="#37495a"/><stop offset=".65" stop-color="#172131"/><stop offset="1" stop-color="#070d18"/></linearGradient>
<radialGradient id="trimBnc" cx=".32" cy=".21" r=".86"><stop stop-color="#e2ecf0"/><stop offset=".26" stop-color="#9baabe"/><stop offset=".5" stop-color="#52647b"/><stop offset=".8" stop-color="#a9bdd3"/><stop offset="1" stop-color="#374463"/></radialGradient>
<radialGradient id="polyBnc" cx=".32" cy=".14" r=".92"><stop stop-color="#647084"/><stop offset=".32" stop-color="#344151"/><stop offset=".68" stop-color="#141e2b"/><stop offset="1" stop-color="#04070b"/></radialGradient>
<g id="lead5">
 <ellipse cx=".5" cy="2.5" rx="17.1" ry="16.1" fill="#07101c" opacity=".66"/>
 <circle r="15.7" fill="url(#metal)" stroke="#172534" stroke-width="1"/>
 <circle r="13.8" fill="url(#trimBnc)" stroke="#3b495d" stroke-width=".75"/>
 <circle r="12.9" stroke="#172637" stroke-dasharray=".67 1.5" fill="none" stroke-width="3.1"/>
 <circle r="11.35" fill="url(#metal)" stroke="#91a3b7" stroke-width=".65"/>
 <circle r="9.8" fill="url(#polyBnc)" stroke="#040810" stroke-width=".8"/>
 <path d="M-8 -6A10 10 0 0 1 6 -8" fill="none" stroke="#d0ddec" stroke-width="1" opacity=".72"/>
 <circle r="8.3" fill="url(#polyBnc)" stroke="currentColor" stroke-width="2.1"/>
 <circle cy="1" r="6.25" fill="#06101a" stroke="#06111d"/>
</g>
<g id="socket6">
 <rect x="-16.4" y="-2" width="32.8" height="4" rx="1.3" fill="url(#metal)" stroke="#0a1827" stroke-width=".8"/>
 <circle r="14" fill="url(#metal)" stroke="#273648" stroke-width="1"/>
 <circle r="12.3" fill="#17202d" stroke="#64768d" stroke-width="1"/>
 <circle r="9.4" fill="#293440" stroke="url(#metal)" stroke-width="2.7"/>
 <circle cx="0" cy=".25" r="6" fill="#c6c3ad" stroke="#0d1420" stroke-width="1"/>
 <circle cx=".2" cy=".4" r="2.35" fill="#100d0a" stroke="#c19341" stroke-width=".9"/>
</g>
<g id="wire6">
 <path d="M0 1C0 12 6 18 7 27S6 40 4 54" fill="none" stroke="#02050a" stroke-width="10.8" stroke-linecap="round"/>
 <path d="M0 1C0 12 6 18 7 27S6 40 4 54" fill="none" stroke="#1b2631" stroke-width="8" stroke-linecap="round"/>
 <path d="M-1.5 1C-1.5 12 4.5 18 5.5 27S4.5 40 2.5 54" fill="none" stroke="#465363" stroke-width="1.5"/>
 <path d="M0 1Q0 7 3 14" fill="none" stroke="#1a232f" stroke-width="11.6" stroke-linecap="round"/>
 <path d="M-2.6 0Q-3 6 .6 15" fill="none" stroke="#485365" stroke-width="2.2" stroke-linecap="round"/>
 <path d="M-4.8 5Q0 7 5 4M-4.4 8Q1 11 6 7M-3.6 11Q2 14 7 10M-2.5 14Q3 17 8 13" fill="none" stroke="#070c15" stroke-width="1.4"/>
 <path d="M-1 18Q4 21 9 16" fill="none" stroke="currentColor" stroke-width="2.8"/>
</g>
</defs></svg>
<svg aria-hidden="true" width="0" height="0" style="position:absolute;pointer-events:none"><defs><filter id="etch4" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="3" stitchTiles="stitch" result="noise"/><feColorMatrix in="noise" type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.9" intercept="-.43"/><feFuncG type="linear" slope="1.9" intercept="-.43"/><feFuncB type="linear" slope="1.9" intercept="-.43"/><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><pattern id="frost4" patternUnits="userSpaceOnUse" width="148" height="148"><rect width="148" height="148" filter="url(#etch4)"/></pattern></defs></svg>
<header class="ehdr"><svg aria-hidden="true" focusable="false" class="glass-noise"><rect width="100%" height="100%" fill="url(#frost4)"/></svg>
<button class="emob emenubtn" data-action="menu" aria-expanded="false" aria-controls="ee-menu"></button>

<div class="elogo"><a class="home-link" href="#" aria-label="EE Review home" title="Home"><b>EE<span>Review</span></b><small>Home</small></a></div>
<div class="eside"></div><button type="button" data-action="tree5" class="phoneLessons5" aria-expanded="false" aria-controls="tree-list5">All lessons<svg class="eico" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 7 7-7 7"/></svg></button>
<button class="esearch" data-action="search" aria-label="Search lessons, equations and paths"></button>
<div class="etool"><button class="ecur" data-action="ref" aria-label="Quick reference"></button></div>
</header>
<div id="ee-menu" class="emenu" hidden></div>
<template id="template6"><svg class="whole6" viewBox="-23 -4 742 346" aria-label="Learner analog oscilloscope with calibrated scales and separate fine adjustments" role="group"><defs>
<linearGradient id="case" x1="0" y1="0" x2=".34" y2="1"><stop stop-color="#89a6bc" offset="0"/><stop stop-color="#405972" offset="0.5"/><stop stop-color="#202f42" offset="1"/></linearGradient>
<linearGradient id="ivory" x1="0" y1="0" x2=".34" y2="1"><stop stop-color="#fffdf1" offset="0"/><stop stop-color="#e2dcca" offset="0.5"/><stop stop-color="#b6b3a8" offset="1"/></linearGradient>
<linearGradient id="panel" x1="0" y1="0" x2=".34" y2="1"><stop stop-color="#eee9de" offset="0"/><stop stop-color="#dedcd1" offset="0.5"/><stop stop-color="#cbc8bd" offset="1"/></linearGradient>
<radialGradient id="glass" cx=".35" cy=".25" r=".8"><stop stop-color="#064237" offset="0"/><stop stop-color="#032e2d" offset="0.3333333333333333"/><stop stop-color="#031c1b" offset="0.6666666666666666"/><stop stop-color="#021416" offset="1"/></radialGradient>
<pattern id="scan" width="8" height="3" patternUnits="userSpaceOnUse"><path d="M0 0H8" stroke="#001a00" opacity=".52"/></pattern>
<filter id="halo" x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="4.4"/></filter>
<filter id="phosphor" x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="1.7"/></filter>
<clipPath id="crtClip"><rect width="300" height="240"/></clipPath>
<clipPath id="gateClip"><rect id="delayWindow" x="90" width="75" height="240"/></clipPath>
<path id="sine" fill="none" stroke-linejoin="round" stroke-linecap="round"/></defs>
<defs><clipPath id="window6"><rect id="area6" x="-23" y="-4" width="742" height="346"/></clipPath><clipPath id="frontCRT6"><rect x="164" y="5" width="341" height="274"/></clipPath></defs><g clip-path="url(#window6)"><g id="analog-panel">
<rect x="-3" y="5" width="718" height="325" rx="14" fill="#061524" stroke="none"/><rect x="-4" y="-3" width="718" height="326" rx="13" fill="url(#case)" stroke="#8bafc5"/><rect x="1" y="1" width="708" height="317" rx="10" fill="url(#panel)" stroke="#322f2d"/><rect x="5" y="5" width="700" height="309" rx="7" fill="none" stroke="#9f9a8e"/>
<text x="65" y="26" style="font:italic 800 21px 'Segoe UI',Arial,sans-serif;letter-spacing:-1px;fill:#203950">Learner</text>
<path d="M6 155H113V165H161M161 6V277H505V6M506 77H702M549 178H702M649 77V178M554 178V273M654 178V310M552 270H653" stroke="#797871" stroke-width="1.15" fill="none"/>
<g transform="translate(0 0)"><text x="30" y="23" text-anchor="middle" style="font:700 7.2px Arial,sans-serif;fill:#202731">POSITION</text><g transform="translate(30 41) scale(1.07)" data-dial="ap1" aria-label="CH 1 position" role="slider"><title>CH 1 position</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text x="30" y="69" text-anchor="middle" style="font:700 10.6px Arial,sans-serif;fill:#202731">CH 1</text>
<g transform="translate(30 88) scale(0.84)"><g transform="translate(0 0)" data-key="ground1" role="button" aria-label="DC" aria-pressed="true"><rect x="-15" y="-8" width="32" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-16" y="-10" width="32" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">DC</text></g></g>
<text x="30" y="108" text-anchor="middle" style="font:700 7.2px Arial,sans-serif;fill:#202731">1 MΩ</text><use href="#lead5" color="#22242b" transform="translate(30 129) scale(.98)"/>
<text x="89" y="44" text-anchor="middle" style="font:700 9.5px Arial,sans-serif;fill:#202731">VOLTS/DIV</text>
<g transform="translate(89 91)"><circle cx="1" cy="2" r="40" fill="#9d978d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="40" fill="url(#ivory)" stroke="#787571" stroke-width="1"/>
 <g transform="rotate(-114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">500</text></g><g transform="rotate(-76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">200</text></g><g transform="rotate(-38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">100</text></g><g transform="rotate(0)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">50</text></g><g transform="rotate(38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">20</text></g><g transform="rotate(76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">10</text></g><g transform="rotate(114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">5</text></g>
 <text x="0" y="35" text-anchor="middle" style="font:700 8px Arial,sans-serif;fill:#202731">mV</text>
 <g data-dial="av1" aria-label="CH 1 volts per division" role="slider"><title>CH 1 volts per division • calibrated steps</title><circle cx="0.5" cy="1.1" r="24" fill="#56534d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="23" fill="url(#knurl)" stroke="#383531" stroke-width="1"/><circle r="21.3" stroke="#aea99d" stroke-width="4" stroke-dasharray="1.4 2.2" fill="none"/><circle cx="0" cy="0" r="17" fill="#151c20" stroke="none" stroke-width="1"/>
 <g class="arm6"><path d="M-3 -16L0 -28L3 -16Z" fill="#fff9e5" stroke="#38322e" stroke-width=".6"/></g><circle cx="0" cy="0" r="39" fill="transparent" stroke="none" stroke-width="1"/></g>
 <g data-dial="av1Trim" aria-label="CH 1 volts per division fine adjustment" role="slider"><title>CH 1 volts per division • variable adjustment</title><circle cx="0" cy="0" r="13" fill="url(#ruby)" stroke="#660a08" stroke-width="1"/><circle r="12" fill="none" stroke="#ff5f4d" stroke-width="1.8" stroke-dasharray="1 1.4"/>
 <g class="arm6" transform="rotate(130)"><path d="M0 -12v5" stroke="#fff" stroke-width="2"/></g><text x="0" y="2" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#fff2e7">VAR</text></g></g>
<circle cx="77" cy="142" r="4" fill="#504b42" stroke="#797364" stroke-width="1"/><circle id="av1uncal" cx="77" cy="142" r="3.1" fill="#ff4f27" opacity="0"/><text x="101" y="145" text-anchor="middle" style="font:700 7.5px Arial,sans-serif;fill:#943c27">UNCAL</text>
</g><g transform="translate(0 145)"><text x="30" y="23" text-anchor="middle" style="font:700 7.2px Arial,sans-serif;fill:#202731">POSITION</text><g transform="translate(30 41) scale(1.07)" data-dial="ap2" aria-label="CH 2 position" role="slider"><title>CH 2 position</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text x="30" y="69" text-anchor="middle" style="font:700 10.6px Arial,sans-serif;fill:#202731">CH 2</text>
<g transform="translate(30 88) scale(0.84)"><g transform="translate(0 0)" data-key="ground2" role="button" aria-label="DC" aria-pressed="true"><rect x="-15" y="-8" width="32" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-16" y="-10" width="32" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">DC</text></g></g>
<text x="30" y="108" text-anchor="middle" style="font:700 7.2px Arial,sans-serif;fill:#202731">1 MΩ</text><use href="#lead5" color="#22242b" transform="translate(30 129) scale(.98)"/>
<text x="89" y="44" text-anchor="middle" style="font:700 9.5px Arial,sans-serif;fill:#202731">VOLTS/DIV</text>
<g transform="translate(89 91)"><circle cx="1" cy="2" r="40" fill="#9d978d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="40" fill="url(#ivory)" stroke="#787571" stroke-width="1"/>
 <g transform="rotate(-114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">500</text></g><g transform="rotate(-76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">200</text></g><g transform="rotate(-38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">100</text></g><g transform="rotate(0)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">50</text></g><g transform="rotate(38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">20</text></g><g transform="rotate(76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">10</text></g><g transform="rotate(114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">5</text></g>
 <text x="0" y="35" text-anchor="middle" style="font:700 8px Arial,sans-serif;fill:#202731">mV</text>
 <g data-dial="av2" aria-label="CH 2 volts per division" role="slider"><title>CH 2 volts per division • calibrated steps</title><circle cx="0.5" cy="1.1" r="24" fill="#56534d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="23" fill="url(#knurl)" stroke="#383531" stroke-width="1"/><circle r="21.3" stroke="#aea99d" stroke-width="4" stroke-dasharray="1.4 2.2" fill="none"/><circle cx="0" cy="0" r="17" fill="#151c20" stroke="none" stroke-width="1"/>
 <g class="arm6"><path d="M-3 -16L0 -28L3 -16Z" fill="#fff9e5" stroke="#38322e" stroke-width=".6"/></g><circle cx="0" cy="0" r="39" fill="transparent" stroke="none" stroke-width="1"/></g>
 <g data-dial="av2Trim" aria-label="CH 2 volts per division fine adjustment" role="slider"><title>CH 2 volts per division • variable adjustment</title><circle cx="0" cy="0" r="13" fill="url(#ruby)" stroke="#660a08" stroke-width="1"/><circle r="12" fill="none" stroke="#ff5f4d" stroke-width="1.8" stroke-dasharray="1 1.4"/>
 <g class="arm6" transform="rotate(130)"><path d="M0 -12v5" stroke="#fff" stroke-width="2"/></g><text x="0" y="2" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#fff2e7">VAR</text></g></g>
<circle cx="77" cy="142" r="4" fill="#504b42" stroke="#797364" stroke-width="1"/><circle id="av2uncal" cx="77" cy="142" r="3.1" fill="#ff4f27" opacity="0"/><text x="101" y="145" text-anchor="middle" style="font:700 7.5px Arial,sans-serif;fill:#943c27">UNCAL</text>
</g>
<text x="145" y="69" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">VERT</text><text x="145" y="78" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">MODE</text>
<rect x="131" y="85" width="28" height="126" rx="1" fill="#333534" stroke="none"/>
<g transform="translate(145 99) scale(0.84)"><g transform="translate(0 0)" data-key="ch1" role="button" aria-label="CH 1" aria-pressed="true"><rect x="-13" y="-8" width="28" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-14" y="-10" width="28" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">CH 1</text></g></g><g transform="translate(145 123.6) scale(0.84)"><g transform="translate(0 0)" data-key="alt" role="button" aria-label="ALT" aria-pressed="false"><rect x="-13" y="-8" width="28" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-14" y="-10" width="28" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">ALT</text></g></g><g transform="translate(145 148.2) scale(0.84)"><g transform="translate(0 0)" data-key="add" role="button" aria-label="ADD" aria-pressed="false"><rect x="-13" y="-8" width="28" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-14" y="-10" width="28" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">ADD</text></g></g><g transform="translate(145 172.8) scale(0.84)"><g transform="translate(0 0)" data-key="ch2" role="button" aria-label="CH 2" aria-pressed="false"><rect x="-13" y="-8" width="28" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-14" y="-10" width="28" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">CH 2</text></g></g><g transform="translate(145 197.4) scale(0.84)"><g transform="translate(0 0)" data-key="invert" role="button" aria-label="INV 2" aria-pressed="false"><rect x="-13" y="-8" width="28" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-14" y="-10" width="28" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">INV 2</text></g></g>
<use href="#screw" transform="translate(145 36) rotate(45) scale(1.07)"/><use href="#screw" transform="translate(145 244) rotate(40) scale(1.02)"/>
<g transform="translate(90 301) scale(0.89)"><g transform="translate(0 0)" data-key="mag" role="button" aria-label="×10 MAG" aria-pressed="false"><rect x="-24" y="-8" width="50" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-25" y="-10" width="50" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">×10 MAG</text></g></g><g transform="translate(139 301) scale(0.85)"><g transform="translate(0 0)" data-key="areset" role="button" aria-label="RESET" aria-pressed="false"><rect x="-19" y="-8" width="40" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-20" y="-10" width="40" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">RESET</text></g></g>
<rect x="167" y="9" width="338" height="269" rx="6" fill="#817d72" stroke="none"/><rect x="165" y="6" width="338" height="269" rx="6" fill="url(#ivory)" stroke="#a29e95"/>
<rect x="178" y="16" width="316" height="252" rx="8" fill="#292b29" stroke="#928f83"/><rect x="181" y="18" width="310" height="250" rx="7" fill="#020a09" stroke="none"/>
<use href="#screw" transform="translate(171 13) rotate(0) scale(0.86)"/><use href="#screw" transform="translate(498 13) rotate(66) scale(0.86)"/><use href="#screw" transform="translate(171 268) rotate(132) scale(0.86)"/><use href="#screw" transform="translate(498 268) rotate(198) scale(0.86)"/>
<g id="crt-screen" transform="translate(186 23)">
<rect x="-2" y="-2" width="304" height="244" rx="6" fill="url(#glass)" stroke="none"/>
<g id="graticule" color="#70d9af"><g stroke="currentColor" stroke-opacity=".43" fill="none" stroke-width=".76">
<path d="M0 0v240M30 0v240M60 0v240M90 0v240M120 0v240M150 0v240M180 0v240M210 0v240M240 0v240M270 0v240M300 0v240M0 0h300M0 30h300M0 60h300M0 90h300M0 120h300M0 150h300M0 180h300M0 210h300M0 240h300"/>
<path d="M0 120h300M150 0v240" stroke-opacity=".8"/>
<path d="M0 120h300" stroke-opacity=".85" stroke-dasharray=".86 5.14" stroke-width="5"/>
<path d="M150 0v240" stroke-opacity=".85" stroke-dasharray=".86 5.14" stroke-width="5"/></g></g>
<path d="M0 48H300M0 192H300" stroke="#8ddcb9" opacity=".45" stroke-dasharray="1.8 4.2"/>
<g clip-path="url(#crtClip)"><g id="beam">
<use href="#sine" stroke="#13fb72" stroke-width="5" opacity=".11" filter="url(#halo)"/>
<use href="#sine" stroke="#13ff79" stroke-width="2.2" opacity=".53" filter="url(#phosphor)"/>
<use id="core" href="#sine" stroke="#b9ffd1" stroke-width="2.2"/>
<g id="second" visibility="hidden"><path id="chTwo" stroke-dasharray="5 4" stroke="#74efa5" fill="none" stroke-width="2"/><use href="#chTwo" filter="url(#halo)" stroke-width="3" opacity=".2"/></g>
<g id="gate" visibility="hidden" clip-path="url(#gateClip)"><use href="#sine" stroke="#d6ffe0" stroke-width="3.5"/><use href="#sine" stroke="#34ff78" stroke-width="10" filter="url(#halo)"/></g>
</g></g>
<rect x="0" y="0" width="300" height="240" rx="5" fill="url(#scan)" stroke="none"/>
<path d="M0 2H190Q50 18 0 140Z" fill="#acfff6" opacity=".055"/>
</g>
<g transform="translate(183 292) scale(0.89)" data-dial="intensity" aria-label="Trace intensity" role="slider"><title>Trace intensity</title><g class="arm6" transform="rotate(83)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g><text x="183" y="312" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">INTENSITY</text>
<g transform="translate(234 292) scale(0.89)" data-dial="focus" aria-label="Focus" role="slider"><title>Focus</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g><text x="234" y="312" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">FOCUS</text>
<g transform="translate(284 292) scale(0.89)" data-dial="illum" aria-label="Graticule illumination" role="slider"><title>Graticule illumination</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g><text x="284" y="312" text-anchor="middle" style="font:700 7.2px Arial,sans-serif;fill:#202731">SCALE ILLUM</text>
<use href="#screw" transform="translate(326 292) rotate(23) scale(0.91)"/><use href="#screw" transform="translate(348 292) rotate(-18) scale(0.91)"/>
<g transform="translate(392 291) scale(1.03)" data-dial="apx" aria-label="Horizontal position" role="slider"><title>Horizontal position</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g><text x="392" y="312" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">POSITION</text>
<text x="457" y="289" text-anchor="middle" style="font:700 7.4px Arial,sans-serif;fill:#202731">CALIBRATOR</text><circle cx="437" cy="301" r="8" fill="url(#knurl)" stroke="none" stroke-width="1"/><circle cx="478" cy="301" r="8" fill="url(#knurl)" stroke="none" stroke-width="1"/>
<path d="M437 301H478" stroke="#4b4a47" stroke-width="7" stroke-linecap="round"/><path d="M437 299H478" stroke="#eee3cd" stroke-width="2.7" stroke-linecap="round"/>
<text id="delayValue" x="544" y="74" text-anchor="middle" style="font:700 7.5px Consolas;fill:#202731">3.00</text><text x="544" y="18" text-anchor="middle" style="font:700 7.5px Arial,sans-serif;fill:#202731">DELAY TIME POS</text>
<circle cx="544" cy="45" r="23" fill="url(#metal)" stroke="#4a4a48" stroke-width="1"/><circle cx="544" cy="45" r="20" fill="none" stroke="#404548" stroke-dasharray="1 2" stroke-width="4"/>
<g transform="translate(544 45) scale(1.34)" data-dial="delay" aria-label="B sweep delay in A divisions" role="slider"><title>B sweep delay in A divisions</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text x="605" y="18" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">B SOURCE</text><g transform="translate(605 34) scale(0.86)"><g transform="translate(0 0)" data-key="bsource" role="button" aria-label="DELAY" aria-pressed="true"><rect x="-20.5" y="-8" width="43" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-21.5" y="-10" width="43" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">DELAY</text></g></g><g transform="translate(605 58) scale(0.86)"><g transform="translate(0 0)" data-key="bslope" role="button" aria-label="RISING" aria-pressed="false"><rect x="-20.5" y="-8" width="43" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-21.5" y="-10" width="43" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">RISING</text></g></g>
<text x="671" y="18" text-anchor="middle" style="font:700 8.4px Arial,sans-serif;fill:#202731">B TRIGGER</text><text x="671" y="29" text-anchor="middle" style="font:700 7.7px Arial,sans-serif;fill:#202731">LEVEL</text><g transform="translate(671 52) scale(1.35)" data-dial="bl" aria-label="B trigger level" role="slider"><title>B trigger level</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text x="523" y="95" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#202731">HORIZ</text><text x="523" y="103" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#202731">MODE</text>
<g transform="translate(525 119) scale(0.83)"><g transform="translate(0 0)" data-key="main" role="button" aria-label="A" aria-pressed="true"><rect x="-16" y="-8" width="34" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-17" y="-10" width="34" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">A</text></g></g><g transform="translate(525 140) scale(0.83)"><g transform="translate(0 0)" data-key="inten" role="button" aria-label="INTEN" aria-pressed="false"><rect x="-16" y="-8" width="34" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-17" y="-10" width="34" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">INTEN</text></g></g><g transform="translate(525 161) scale(0.83)"><g transform="translate(0 0)" data-key="mix" role="button" aria-label="MIX" aria-pressed="false"><rect x="-16" y="-8" width="34" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-17" y="-10" width="34" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">MIX</text></g></g><g transform="translate(525 182) scale(0.83)"><g transform="translate(0 0)" data-key="delayed" role="button" aria-label="B" aria-pressed="false"><rect x="-16" y="-8" width="34" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-17" y="-10" width="34" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">B</text></g></g>
<text x="592" y="90" text-anchor="middle" style="font:700 9.1px Arial,sans-serif;fill:#202731">A TIME/DIV</text>
<g transform="translate(593 134)"><circle cx="1" cy="2" r="40" fill="#9d978d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="40" fill="url(#ivory)" stroke="#787571" stroke-width="1"/>
 <g transform="rotate(-114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">2000</text></g><g transform="rotate(-76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">1000</text></g><g transform="rotate(-38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">500</text></g><g transform="rotate(0)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">200</text></g><g transform="rotate(38)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">100</text></g><g transform="rotate(76)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">50</text></g><g transform="rotate(114)"><path d="M0 -29v4" stroke="#2b333b"/><text x="0" y="-31" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">20</text></g>
 <text x="0" y="35" text-anchor="middle" style="font:700 8px Arial,sans-serif;fill:#202731" id="sweep-unit6">µs</text>
 <g data-dial="at" aria-label="Sweep time per division" role="slider"><title>Sweep time per division • calibrated steps</title><circle cx="0.5" cy="1.1" r="24" fill="#56534d" stroke="none" stroke-width="1"/><circle cx="0" cy="0" r="23" fill="url(#knurl)" stroke="#383531" stroke-width="1"/><circle r="21.3" stroke="#aea99d" stroke-width="4" stroke-dasharray="1.4 2.2" fill="none"/><circle cx="0" cy="0" r="17" fill="#151c20" stroke="none" stroke-width="1"/>
 <g class="arm6"><path d="M-3 -16L0 -28L3 -16Z" fill="#fff9e5" stroke="#38322e" stroke-width=".6"/></g><circle cx="0" cy="0" r="39" fill="transparent" stroke="none" stroke-width="1"/></g>
 <g data-dial="atTrim" aria-label="Sweep time per division fine adjustment" role="slider"><title>Sweep time per division • variable adjustment</title><circle cx="0" cy="0" r="13" fill="url(#ruby)" stroke="#660a08" stroke-width="1"/><circle r="12" fill="none" stroke="#ff5f4d" stroke-width="1.8" stroke-dasharray="1 1.4"/>
 <g class="arm6" transform="rotate(130)"><path d="M0 -12v5" stroke="#fff" stroke-width="2"/></g><text x="0" y="2" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#fff2e7">VAR</text></g></g>
<circle cx="642" cy="127" r="4" fill="#504b42" stroke="#797364" stroke-width="1"/><circle id="atuncal" cx="642" cy="127" r="3.1" fill="#ff4f27" opacity="0"/><text x="638" y="141" text-anchor="middle" style="font:700 5.4px Arial,sans-serif;fill:#913b2d">UNCAL</text>
<text x="675" y="92" text-anchor="middle" style="font:700 7.5px Arial,sans-serif;fill:#202731">B TIME/DIV</text><g transform="translate(675 114) scale(1.1)" data-dial="bt" aria-label="Delayed time per division" role="slider"><title>Delayed time per division</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text id="bval" x="675" y="140" text-anchor="middle" style="font:700 10px Consolas,monospace;fill:#202731">50 µs</text>
<use href="#socket6" transform="translate(665 160) rotate(0) scale(0.85)"/><text x="690" y="163" text-anchor="middle" style="font:700 7px Arial;fill:#202731">EXT B</text>
<text x="529" y="210" text-anchor="middle" style="font:700 7.3px Arial,sans-serif;fill:#202731">MODE</text><g transform="translate(529 229) scale(0.85)"><g transform="translate(0 0)" data-key="auto" role="button" aria-label="AUTO" aria-pressed="false"><rect x="-17.5" y="-8" width="37" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-18.5" y="-10" width="37" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">AUTO</text></g></g><g transform="translate(529 250) scale(0.85)"><g transform="translate(0 0)" data-key="norm" role="button" aria-label="NORM" aria-pressed="true"><rect x="-17.5" y="-8" width="37" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-18.5" y="-10" width="37" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">NORM</text></g></g>
<text x="575" y="196" text-anchor="middle" style="font:700 7.7px Arial,sans-serif;fill:#202731">SOURCE</text>
<g transform="translate(575 214) scale(0.85)"><g transform="translate(0 0)" data-key="src1" role="button" aria-label="CH 1" aria-pressed="true"><rect x="-15.5" y="-8" width="33" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-16.5" y="-10" width="33" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">CH 1</text></g></g><g transform="translate(575 236) scale(0.85)"><g transform="translate(0 0)" data-key="src2" role="button" aria-label="CH 2" aria-pressed="false"><rect x="-15.5" y="-8" width="33" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-16.5" y="-10" width="33" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">CH 2</text></g></g><g transform="translate(575 258) scale(0.85)"><g transform="translate(0 0)" data-key="ext" role="button" aria-label="EXT" aria-pressed="false"><rect x="-15.5" y="-8" width="33" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-16.5" y="-10" width="33" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">EXT</text></g></g>
<text x="622" y="196" text-anchor="middle" style="font:700 7.7px Arial,sans-serif;fill:#202731">SLOPE</text><g transform="translate(622 215) scale(0.85)"><g transform="translate(0 0)" data-key="aslope" role="button" aria-label="RISING" aria-pressed="true"><rect x="-21" y="-8" width="44" height="20" rx="4" fill="#0a151e" stroke="none"/><rect class="cap" x="-22" y="-10" width="44" height="20" rx="4" stroke="#56564c" fill="url(#ivory)"/><text x="0" y="3" text-anchor="middle" style="font:700 8.5px Arial,sans-serif;fill:#262728">RISING</text></g></g>
<circle cx="614" cy="241" r="4" fill="#504b42" stroke="#797364" stroke-width="1"/><circle id="aled" cx="614" cy="241" r="3.1" fill="#8dda54" opacity="0"/><text x="631" y="243" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#202731">TRIG</text>
<text id="aval" x="622" y="261" text-anchor="middle" style="font:700 10px Consolas,monospace;fill:#2f3438">0 mV</text>
<text x="678" y="195" text-anchor="middle" style="font:700 7.6px Arial,sans-serif;fill:#202731">A TRIGGER</text><text x="678" y="207" text-anchor="middle" style="font:700 7.9px Arial,sans-serif;fill:#202731">LEVEL</text>
<g transform="translate(678 230) scale(1.3)" data-dial="al" aria-label="Trigger level" role="slider"><title>Trigger level</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text x="659" y="221" text-anchor="middle" style="font:700 10px Arial,sans-serif;fill:#202731">−</text><text x="697" y="221" text-anchor="middle" style="font:700 10px Arial,sans-serif;fill:#202731">+</text><text x="678" y="261" text-anchor="middle" style="font:700 7.5px Arial;fill:#202731">EXT A</text><use href="#socket6" transform="translate(678 282) rotate(0) scale(1.05)"/>
<text x="603" y="280" text-anchor="middle" style="font:700 7.1px Arial,sans-serif;fill:#202731">A TRIG HOLDOFF</text><g transform="translate(603 296) scale(1.02)" data-dial="holdoff" aria-label="Added trigger holdoff" role="slider"><title>Added trigger holdoff</title><g class="arm6" transform="rotate(0)"><use href="#blackDial" transform="translate(0 0) rotate(0) scale(1)"/></g><circle cx="0" cy="0" r="15" fill="transparent" stroke="none" stroke-width="1"/></g>
<text id="rate" x="546" y="294" text-anchor="middle" style="font:700 9px Consolas,monospace;fill:#353a40"></text>
<text x="546" y="305" text-anchor="middle" style="font:700 7px Arial,sans-serif;fill:#202731">SWEEPS / S</text>
<use href="#screw" transform="translate(637 296) rotate(12) scale(0.94)"/>
</g>
<g id="cords6" pointer-events="none">
<path d="M30 129C30 143 15 146 4 153Q-16 166 -15 189L-11 342" stroke="#030911" stroke-width="9.7" stroke-linecap="round" fill="none"/>
<path d="M30 129C30 143 15 146 4 153Q-16 166 -15 189L-11 342" stroke="#253341" stroke-width="7.3" stroke-linecap="round" fill="none"/>
<path d="M28 129C28 142 14 145 3 151Q-18 165 -17 189L-13 342" stroke="#506273" stroke-width="1.6" stroke-linecap="round" fill="none"/>
<path d="M30 129Q30 140 20 144" stroke="#0f1923" stroke-width="10.7" stroke-linecap="round" fill="none"/>
<path d="M28 128Q28 139 18 142" stroke="#425164" stroke-width="2" stroke-linecap="round" fill="none"/>
<path d="M25 132l10 2M24 135l10 4M22 138l8 5M20 140l7 6" stroke="#070e14" stroke-width="1.3"/>
<path d="M13 143l4 8" stroke="#ffda39" stroke-width="3"/>
<use href="#wire6" color="#67d8ff" transform="translate(30 274) scale(1 1.36)"/>
</g></g></svg></template>

<p role="status" class="storage-message" hidden>Browser storage is unavailable. Use Learning data to download your work before closing this page.</p>
<div class="elayout">

<aside id="tree-list5" class="outline5" hidden aria-label="Lesson navigation"></aside><main class="emain"></main>
</div>`;
const q=s=>host.querySelector(s), main=q(".emain"), paths={
 fe:"M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 7h8M8 11h4m-4 4 2 2 5-5",
 courses:"M2 6 12 2l10 4-10 4zM2 11l10 4 10-4M2 16l10 4 10-4",learn:"M12 5c-4-2.7-8-2-10-1v15c3-1.3 7-1.3 10 1 3-2.3 7-2.3 10-1V4c-2-1-6-1.7-10 1v15",
 ref:"M4 4v16M8 4v16m5-16v16m3-16 4 16",
 labs:"M9 3h6m-5 0v7L4 20a.8.8 0 0 0 .8 1h14.4a.8.8 0 0 0 .8-1L14 10V3M8 14h8",
 jobs:"M8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 19h9a3.5 3.5 0 1 0 0-7H7a3.5 3.5 0 1 1 0-7h9",
 prep:"M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3zM8 8h8m-8 4h5",
 work:"M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18",
 save:"M5 4Q5 2.8 7 2.8h10q2 0 2 2V21l-7-4.5L5 21z",
 link:"M5 12h14m-6-6 6 6-6 6",next:"m9 6 6 6-6 6",
 search:"M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5",
 sun:"M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
 moon:"M21 13.5a9.2 9.2 0 0 1-10.5-11A9.5 9.5 0 1 0 21 13.5Z",
 wave:"M1 12q5-17 11 0t11 0",reset:"M4 5v6h6M4 11a8 8 0 1 1 1 6",menu:"M3 6h18M3 12h18M3 18h18",
 close:"M5 5l14 14M19 5 5 19",key:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5"
};
const ico=k=>'<svg aria-hidden="true" class="eico" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const actions={path:"Learning path",goals:"Choose a goal",fe:"FE exam",scope:"Oscilloscope lab",tuned:"Tuned MOSFET design",outline:"Lesson",learn:"Learn",ref:"Reference",practice:"Practice",jobs:"Career paths",prep:"Interview prep",work:"Projects",interviews:"Interviews",projects:"Projects"};
const frac=(a,b)=>'<span class="efrac"><span>'+a+'</span><span>'+b+'</span></span>';
const cut='<span>f<sub>c</sub> = </span>'+frac("1","2πRC");
const book={
 rc:["RC low-pass filter","Circuit analysis","cutoff frequency bandwidth RC filter gain phase 3 dB pole","Cutoff frequency",cut,"R is resistance in ohms and C is capacitance in farads. The result is in hertz.","Ideal voltage source, unloaded output and ideal components. At cutoff, voltage gain is 1/√2 and phase is −45°.","For 10 kΩ and 22 nF, RC = 220 µs and the cutoff is 723.4 Hz."],
 ohm:["Ohm’s law","Circuit analysis","voltage current resistance ohms","Resistor voltage","V = IR","V is the drop in volts. I is current in amperes entering the positive terminal. R is resistance in ohms.","For an ohmic resistor at the stated operating conditions. Devices with nonlinear current–voltage curves need a different model.","A current of 2 mA through 1.5 kΩ gives a 3 V drop."],
 cap:["Capacitor impedance","Circuit analysis","capacitive reactance impedance xc capacitor Zc","Complex impedance","<span>Z<sub>C</sub> = </span>"+frac("1","j2πfC"),"j is the imaginary unit. Use hertz for f and farads for C. Impedance is in ohms.","Ideal capacitor in sinusoidal steady state, f greater than zero. Account for equivalent series resistance and inductance at higher frequencies.","At 1 kHz a 22 nF capacitor has an impedance of approximately −j7.23 kΩ."],
 tau:["RC time constant","Circuit analysis","tau charging discharge settling step","Time constant","τ = R<sub>eq</sub>C","Use the equivalent resistance seen by the capacitor in ohms and capacitance in farads. The result is in seconds.","For a first-order linear RC response, the voltage covers 63.2% of the distance to its final value in one time constant.","A 10 kΩ resistor and a 22 nF capacitor give τ = 220 µs. After 1.1 ms the response has covered about 99.3% of the step."],
 div:["Voltage divider","Circuit analysis","resistors voltage divider","Output voltage","<span>V<sub>out</sub> = V<sub>in</sub></span>"+frac("R₂","R₁ + R₂"),"R₁ is the upper resistor from input to output. R₂ connects output to ground. Use the same resistance units.","Assumes an ideal source and no load. A resistive load appears in parallel with R₂.","With a 5 V input, 3 kΩ above and 2 kΩ below, the output is 2 V."],
 power:["Three-phase power","Power systems","power triangle apparent active power factor three phase MVA MW transmission","Apparent power","S = √3 V<sub>LL</sub>I<sub>L</sub>","Use line-to-line RMS voltage in volts and RMS line current in amperes. S is in volt-amperes.","Balanced, sinusoidal three-phase system. Active power P equals S times the power factor.","A 24 MW load at 0.96 power factor draws 25 MVA. At 138 kV that is approximately 104.6 A."],
 ct:["Current transformer","Power systems","CT ratio relay protection P&C","Ideal current ratio","<span>I<sub>s</sub> = </span>"+frac("Iₚ","n"),"Iₚ and Iₛ are primary and secondary current magnitudes. n is the rated primary current divided by rated secondary current.","A proportional model assumes correct ratio selection and negligible excitation error. It cannot predict saturation.","A 600 A to 5 A ratio gives n = 120. For a primary current of 240 A, the ideal secondary current is 2 A."]
};
const tracks=[
["Hardware","Hardware systems integration","Own a subsystem from the first interface review through the release decision.","Integration & validation",["Review a reference design","Trace power, clocks and resets. Identify who owns the interface limits."],["Build a validation plan","Translate one requirement into test conditions, measurements and pass criteria."],["Investigate a failed boot","Compare logs with a scope capture. Separate a timing defect from a power problem."],"A rail must stay at or above 0.950 V. The minimum is reported as 0.952 V with a bounded error of ±6 mV. Would you sign off?","The interval is 0.946–0.958 V. It spans the limit, so this measurement cannot demonstrate a pass or prove a failure. Hold sign-off, check the probe point and reduce the uncertainty.","A second setup gives 0.955 V ±2 mV. Which operating conditions still need coverage?","Board release review","Estimate the droop of a 1.000 V rail for a 10 A incremental load, 2 mΩ series resistance and 500 µF supplying the entire increment for 1.2 µs. Ignore inductance and later recovery.","A transient budget, proposed probe arrangement and release memo.","The series drop is 20 mV and the capacitor loses 24 mV. The predicted minimum is 0.956 V. Six millivolts of predicted margin still requires validation.","rc"],
["Protection","Protection & control","Choose and set the relays that detect a fault and open the right breakers. Draw their wiring, and let the control center see and switch the breakers.","Substations & relays",["Read a protection drawing","Identify current transformer ratios, polarity and the zone of protection."],["Evaluate coordination","Compare primary and backup operation for more than one fault location."],["Reconstruct an event","Align relay pickup, trip, current interruption and breaker status on one clock."],"A trip command occurs at 0 ms. Current falls to zero at 53 ms and the local closed indication drops at 60 ms. The remote screen still says closed. What do you know?","Local feedback and interrupted current support opening. A trip command alone cannot confirm position. Verify clock alignment, sample age and mapping before drawing a conclusion from the remote display.","The remote sample is fresh. Which independent evidence would resolve the conflict?","Breaker event review","Use the three event times in the interview case. Compare a remote status sampled eight seconds before the trip with a fresh status taken two seconds after it. Both show closed.","An event timeline, signal map and two competing explanations.","The old sample cannot establish the post-trip position. The fresh discrepancy warrants checking contact mapping, indication quality and source identity. This is a synthetic desktop exercise.","ct"],
["Planning","Transmission planning","Determine whether a new load can be served after one transmission path is lost.","Network studies",["Build the base case","Check voltage bases, loads, generator limits and equipment ratings."],["Screen contingencies","Compare loading and voltages after each outage and investigate unsolved cases."],["Defend a recommendation","Compare mitigation options and identify remaining study requirements."],"Two identical paths share a 24 MW load at 0.96 power factor equally. Each has a 20 MVA post-outage limit. What happens when one path is lost?","Ignoring losses, 24 ÷ 0.96 gives 25 MVA. The two paths each carry 12.5 MVA initially. The survivor would carry 25 MVA, or 125% of its limit. A full AC study must check actual limits and voltages.","Would correcting power factor to unity be enough? Explain the remaining constraint.","Campus load study","At unchanged power factor, find the maximum MW that one 20 MVA path can serve at 0.96 power factor. Compare with 24 MW and repeat at unity power factor. Assume zero losses.","A loading table, limiting assumption and study recommendation.","One path permits 19.2 MW at 0.96 power factor, a shortfall of 4.8 MW. At unity it permits 20 MW, still 4 MW short. These are screening calculations.","power"]
];
const btn=(act,txt,cls="",attrs="")=>'<button type="button" class="'+cls+'" data-action="'+act+'" '+attrs+'>'+txt+'</button>';
const go=(act,name)=>btn(act,name+ico("link"),"elink");
const moduleRange=id=>Math.min(2,Math.floor((id-1)/10));
const back=(act,name)=>btn(act,ico("link")+name,"elink eback");
const crumb=(a,b)=>'<div class="ecrumb">'+a+ico("next")+'<b>'+b+'</b></div>';
const list=(act,title,sub)=>btn(act,'<span>'+title+'<small>'+sub+'</small></span>'+ico("next"));
const modes=(prefix,choices,i,cls="etabs")=>'<div class="'+cls+'">'+choices.map((t,n)=>btn(prefix+n,t,"",'aria-pressed="'+(n===i)+'"')).join("")+'</div>';
const feSpec17={id:"ec-2020-07",effective:"July 2020",checked:"22 Dec 2026",verifiedISO:"2026-12-22",topics:[
["Mathematics","11–17","Algebra, trigonometry and complex numbers|Discrete math and coordinate geometry|Calculus, differential equations, matrices and vectors","A voltage phasor is (3 + j4) V. The symbol j is the imaginary unit. What is its magnitude?","1 V|5 V|7 V|25 V",1,"The two components are perpendicular. Take √(3² + 4²) = 5 V. The angle is about 53° above the real axis.","Express an AC voltage as a phasor, then reconstruct the time signal.","ac"],
["Probability and statistics","4–6","Center and spread of data|Discrete, continuous and conditional probabilities|Weighted outcomes","A tester takes 2 s on 80% of runs and 7 s on the rest. Find its mean run time.","2.5 s|4.5 s|3 s|5 s",2,"Weight each duration by its probability. 0.8 × 2 + 0.2 × 7 = 3 s per run over many runs.","Use the distribution of measurements to justify a production test limit.","limit"],
["Ethics and professional practice","4–6","Duties, codes and model rules|Ownership of designs and confidentiality|Hazards and safeguards","A reviewer asks you to certify a test you know was skipped. What should you do?","Record the gap and escalate it|Sign after a verbal assurance|Leave the pass box checked|Certify it if the design is similar",0,"Certification needs evidence. Correct the record, notify the responsible reviewer and arrange the missing test before sign-off.","Write a release decision that separates measured facts from unresolved risks.","limit"],
["Engineering economics","5–8","Cash flows, annuities and discounting|Cost and risk estimates|Trade-offs and break-even analysis","A retrofit saves $1,100 one year from now. At 10% annual interest, what is that saving worth today?","$1,000|$990|$1,100|$1,210",0,"Divide the future saving by 1.10 for one period. $1,000 today grows to $1,100 after one year.","Decide how much extra you would pay today for a more efficient converter.","thermal"],
["Electrical materials","4–6","Charge carriers, doping and junctions|Electrical and magnetic properties, noise|Heat flow and expansion","A uniform conductor doubles in length and its cross-sectional area halves. Resistivity stays fixed. What happens to R?","R / 4|2R|R|4R",3,"Resistance is ρL/A. Doubling the length doubles R, and halving the area doubles it again.","Explain the voltage drop and heating trade-off when sizing a conductor.","dc"],
["Circuit analysis","11–17","DC and sinusoidal steady state|Kirchhoff’s laws, equivalents, nodes and loops|RMS, phasors and impedance","A 12 V ideal source drives 2 kΩ and 4 kΩ in series. What is the voltage across the 4 kΩ resistor?","4 V|8 V|6 V|12 V",1,"The series current is 12 V / 6 kΩ = 2 mA. Multiply by 4 kΩ to obtain 8 V. The remaining 4 V is across 2 kΩ.","Predict the change when a meter with finite input resistance loads the divider.","dc"],
["Linear systems","5–8","Transient and frequency response|Resonance|Laplace methods and transfer functions","An unloaded RC low-pass has R = 10 kΩ and C = 22 nF. What is its time constant?","22 µs|2.2 ms|220 µs|220 ms",2,"Multiply 10,000 Ω by 22 × 10⁻⁹ F. After 220 µs the step response has covered about 63% of its total change.","Check the predicted step and cutoff frequency on the same filter.","rc"],
["Signal processing","5–8","Sampling rate and aliasing|Analog filter response|Digital filters, recurrences and the z-plane","A 7 kHz sine is sampled at 10 kS/s with no input filter. Where does it appear in the first Nyquist band?","3 kHz|5 kHz|7 kHz|17 kHz",0,"The band extends to 5 kHz. Fold the tone about 5 kHz, or take |7 − 10| kHz = 3 kHz.","Estimate how much an analog filter attenuates an interfering tone before conversion.","rc"],
["Electronics","7–11","Diodes, transistors, bias and switching|Amplifiers and op-amp limits|Instrumentation and power conversion","An ideal inverting amplifier has 2 kΩ at its input and 10 kΩ in feedback. It operates linearly. Find its voltage gain.","+5|−0.2|−5|+6",2,"The inverting input sits at virtual ground with the other input grounded. Current balance gives −10 kΩ / 2 kΩ = −5 V/V.","Compare your predicted inversion with the response of a common-source stage.","tuned"],
["Power systems","8–12","AC power and power factor|Line losses, regulation and winding connections|Transformers, motors and generators","A balanced three-phase load draws 10 A per line at 480 V line-to-line, both RMS. Power factor is 0.8. Find total real power.","3.84 kW|11.52 kW|8.31 kW|6.65 kW",3,"Use √3 × 480 × 10 × 0.8 ≈ 6,651 W. The √3 factor applies here because the voltage is line-to-line.","Explain why a line can reach its current limit before it reaches a real-power target.","ac"],
["Electromagnetics","4–6","Static electric and magnetic fields|Maxwell’s equations and propagation|Wave behavior on transmission lines","A 50 Ω lossless line ends in a 100 Ω resistor. Find the load voltage reflection coefficient.","−⅓|0|+½|+⅓",3,"Use (ZL − Z₀)/(ZL + Z₀) = 50/150. A higher resistive load returns a positive voltage step.","Sketch the waveform you expect at both ends of the cable."],
["Control systems","6–9","Signal paths and feedback blocks|Loop gain, Bode plots and stability|Error, overshoot and settling","For a stable unity negative-feedback loop with forward DC gain 9, what is the steady error for a unit step?","0.9|0.1|1/9|0",1,"With e = 1 − y and y = 9e at steady state, 10e = 1. The output settles to 0.9.","Use a step test to distinguish steady error from transient overshoot."],
["Communications","5–8","Modulation, recovery and coding|Fourier analysis|Channel sharing and digital links","A 1 MHz carrier uses conventional AM with a single 5 kHz tone. How far apart are the two sidebands?","10 kHz|5 kHz|2.5 kHz|1 MHz",0,"The sidebands are at 995 kHz and 1,005 kHz. The difference is 10 kHz.","Choose a tuned stage bandwidth that passes the carrier and both sidebands.","tuned"],
["Computer networks","4–6","Topology, network scope and layered models|Frame switching and packet routing|Monitoring, prevention and security goals","Which field does a conventional Ethernet bridge use to decide where to forward a known unicast frame?","Source IP address|Destination MAC address|Source MAC address|TCP port",1,"A bridge looks up the destination hardware address in its forwarding table. It learns from the source address.","Trace a measurement from a sensor through a switch and a router."],
["Digital systems","8–12","Number bases, gates and logic reduction|Flip-flops, counters and programmable logic|State machines, timing and hazards","A synchronous path has 2 ns clock-to-Q, 5 ns logic delay and 1 ns setup time. Ignore skew and jitter. What is its maximum clock frequency?","200 MHz|100 MHz|143 MHz|125 MHz",3,"The minimum clock period is 2 + 5 + 1 = 8 ns. Its reciprocal is 125 MHz. Hold time needs a separate check.","Measure the remaining setup margin when the clock changes.","timing"],
["Computer systems","5–8","Processor operation|Memory hierarchy and addressing|Peripheral interfaces","A byte-addressable memory has 16 independent address bits. How many bytes can it address?","65,536|16,384|32,768|524,288",0,"Sixteen bits select 2¹⁶ distinct addresses. At one byte per address that is 64 KiB.","Map a timer register to an address and explain the effect of a write.","timer"],
["Software engineering","4–6","Algorithms and growth rates|Data structures and storage|Control flow, implementation and testing","A loop starts at i = 1 and doubles i each time while i < n. Assume exact integers and a constant amount of work per iteration. How does run time grow?","Θ(1)|Θ(n)|Θ(log n)|Θ(n²)",2,"After k iterations i = 2ᵏ. Reaching n takes about log₂(n) iterations. Doubling n adds about one iteration.","Compare worst-case execution time with the deadline for a periodic task.","timer"]
]};
const feTopics17=feSpec17.topics;
const feGroups17=[["Foundations",0,4],["Circuits and signals",4,8],["Electronics and systems",8,13],["Computing",13,17]];
const feGroup17=id=>feGroups17.findIndex(([,a,b])=>id>=a&&id<b);
function welcome17(){
 return '<div class="arrival17"><div class="choices17"><h1>What would you like to do?</h1><nav aria-label="Areas of the site">'+areaRows()+'</nav></div>'+
 '<section class="peek17" aria-label="Interactive circuit preview">'+texture+'<div class="peektitle17"><h2>RC low-pass filter</h2><span>10 kΩ · 22 nF</span></div><div class="screen17"><div class="key17"><span>Input · 1 V peak</span><span id="vout17"></span></div><svg id="signal17" role="img"></svg><div class="times17"><span>0 ms</span><span>1 ms</span><span>2 ms</span></div></div><div class="eknobs preview17"><label for="sweep17"><span>Input frequency<output id="hz17" for="sweep17"></output></span><input id="sweep17" type="range" min="200" step="50" max="2000" value="'+state.tryHz+'"></label></div><div class="erow eapart"><span class="lag17" aria-live="polite"></span>'+go("enterlab","Open lesson")+'</div></section></div>';
}
function paint17(){
 const graph=q("#signal17");if(!graph)return;
 const w=Math.max(1,graph.clientWidth),h=Math.max(1,graph.clientHeight),hz=state.tryHz,x=2*Math.PI*hz*220e-6,lag=Math.atan(x),gain=1/Math.hypot(1,x),cx=w/10,cy=h/6;
 const make=(amp,angle)=>Array.from({length:501},(_,n)=>(n?"L":"M")+(w*n/500).toFixed(2)+" "+(h/2-2*cy*amp*Math.sin(2*Math.PI*hz*0.002*n/500-angle)).toFixed(2)).join("");
 const grid=Array.from({length:11},(_,n)=>"M"+cx*n+" 0v"+h).join("")+Array.from({length:7},(_,n)=>"M0 "+cy*n+"h"+w).join("");
 graph.setAttribute("viewBox","0 0 "+w+" "+h);
 graph.innerHTML='<path d="'+grid+'" stroke="#36618d" opacity=".52"/><path d="M0 '+h/2+'h'+w+' M'+w/2+' 0v'+h+'" stroke="#6184af"/><g fill="none" stroke-linecap="round"><path d="'+make(1,0)+'" stroke="var(--a)" stroke-dasharray="6 5" stroke-width="2.4"/><path d="'+make(gain,lag)+'" stroke="var(--b)" stroke-width="2.7"/></g>';
 const output="Output · "+gain.toFixed(3)+" V peak",phase=(lag*180/Math.PI).toFixed(1)+"° lag";
 q("#vout17").textContent=output;q(".lag17").textContent=phase+" · Calculated";q("#hz17").textContent=freq(hz);
 q("#sweep17").style.setProperty("--pos",(hz-200)/18+"%");q("#sweep17").setAttribute("aria-valuetext",freq(hz));
 graph.setAttribute("aria-label","Calculated steady-state response to a 1 V peak sine at "+freq(hz)+". "+output+", "+phase+". 0.2 ms and 0.5 V per division. Ideal source and no load.");
}
function sessions17(){
 const priority=feTopics17.map(([n,r],i)=>({n,i,r,weight:r.split("–").map(Number).reduce((a,b)=>a+b,0),status:state.fans[i]<0?1:state.fans[i]===feTopics17[i][5]?2:0}))
 .filter(t=>t.status!==2).sort((a,b)=>a.status-b.status||b.weight-a.weight||a.i-b.i);
 const pace=state.pace,slots=priority.slice(0,pace),weeks=Math.ceil(priority.length/pace);
 const outline=slots.map(t=>btn("fesel-"+t.i,"<span>"+(t.status===0?"Retry":"Study")+"</span><strong>"+t.n+"</strong>"+ico("next"),"session17")).join("");
 return '<details class="sessions17"'+(state.plan18?" open":"")+'><summary>Plan my study sessions</summary><div class="schedule17"><div><h3>Weekly pace</h3><label for="pace17">Sessions per week</label><select id="pace17">'+[2,3,4,5].map(n=>'<option '+(n===pace?'selected':'')+'>'+n+'</option>').join("")+'</select><p>One topic per session. Start with missed checks, then try the larger exam areas. Use the handbook, solve the problem and explain the result in your own words.</p></div><div><h3>'+(weeks?"Next "+slots.length+(slots.length>1?" sessions":" session"):"First pass complete")+'</h3>'+outline+'<p aria-live="polite">'+(weeks?weeks+(weeks===1?" week":" weeks")+" for the remaining checks at this pace.":"All checks answered correctly.")+' Leave extra time for mixed practice and a timed exam.</p></div></div></details>';
}
function arrangeBench17(){
 const panel=q(".bench17"),input=q(".bench17 .stimulus5");if(!panel||!input)return;
 const before=getComputedStyle(input).order==="-1";
 if(before?input===panel.firstElementChild:input===panel.lastElementChild)return;
 const anchor=before?panel.firstElementChild:null;
 if(panel.moveBefore)panel.moveBefore(input,anchor);else panel.insertBefore(input,anchor);
}
// Link the exam blueprint to live lessons. Applications are intentionally
// separate from the official weight ranges and the original check questions.
const relatedFE=[
 ["31.1","31.5","31.7","31.12","27.0","3.3"],["31.9","11.15"],["10.15","11.15"],["13.2"],["4.1","4.4","4.2"],["31.10","27.0","1.2"],
 ["3.3","3.10"],["31.13","31.14","17.2","17.9","3.13"],["1.2","13.2"],["27.1","27.4","27.5","27.25"],
 ["31.11","31.15","21.6","21.11"],["3.1","3.9","3.10","3.13"],["21.13","21.14","21.4","21.10"],["32.11","25.9"],["32.1","32.5","32.7","19.1","20.2"],["32.14","32.13","19.4","20.1"],["32.13","32.16","19.9"]
];
function chapter(key){
 const v=pickRow5(key);
 return v?'<a class="chapter-link" href="#module-'+v.id+'/lesson-'+v.n+'">'+v.id+'-'+v.n+' · '+v.row[1]+'</a>':"";
}
// Each case names its assumptions and keeps its controls separate from the scored quick check.
const caseControls={
 evidence:{label:"Evidence available",options:["Only two files found","Operator confirms a skipped run","Third run completed later"],initial:0},
 hours:{label:"Operating hours per year",max:8000,step:100,initial:4000,unit:"h"},
 frame:{label:"Frame in the exchange",options:["1 · Sensor to recorder","2 · Recorder replies","3 · Sensor sends again","4 · After both entries expire"],initial:0},
 limit:{label:"Loop limit n",options:["1","16","512","1024","1025","2048"],initial:3},
 delay:{label:"Interrupt budget",max:40,step:1,initial:25,unit:"µs"}
};
function caseSettings(stored){
 const settings={};
 for(const [id,spec] of Object.entries(caseControls)){
 const v=stored?.[id];
 settings[id]=Number.isInteger(v)&&v>=0&&(spec.options?v<spec.options.length:v<=spec.max&&v%spec.step===0)?v:spec.initial;
 }
 return settings;
}
function caseInput(id){
 const cfg=caseControls[id],v=state.caseValues[id];
 const attr='id="case-'+id+'" data-fe-control="'+id+'"';
 return '<div class="case-input"><label for="case-'+id+'">'+cfg.label+'</label>'+
 (cfg.options?'<select '+attr+'>'+cfg.options.map((t,n)=>'<option value="'+n+'"'+(v===n?' selected':'')+'>'+t+'</option>').join("")+'</select>':
 '<output id="read-'+id+'" for="case-'+id+'">'+withUnit(v,cfg.unit)+'</output><input type="range" '+attr+' style="--pos:'+(100*v/cfg.max)+'%" min="0" max="'+cfg.max+'" step="'+cfg.step+'" value="'+v+'">')+'</div>';
}
const feCases={
 2:{
 title:"Can you sign the test report?",
 intro:"A board must start at −20 °C, 25 °C and 70 °C. The draft report says all three runs passed. You can verify the first two. Before choosing a record below, write exactly what you can certify about the hot start.",
 controls:["evidence"],
 check:"If an analysis predicts a pass at 70 °C, can it fill the test row?",
 answer:"Keep the prediction separate. It cannot serve as an observed result. If an authorized reviewer changes the verification method, document that decision and the evidence behind it.",
 transfer:"In the tolerance lesson, distinguish a simulated yield from the number of boards that passed a physical test.",
 source:"NSPE Code of Ethics · II.3.a",url:"https://www.nspe.org/categories/code-ethics/ii3a"
 },
 3:{
 title:"Is the efficient converter worth $180 more?",
 intro:"Two converters deliver the same output. One draws 100 W less whenever it runs and costs $180 more today. Assume five years, electricity at $0.12/kWh, an 8% annual discount rate, equal maintenance and resale values, and savings at each year’s end. Predict the effect of halving the run time.",
 controls:["hours"],
 check:"What annual use would just cover the premium?",
 answer:"Each additional hour of use per year saves $0.012 annually. Divide $180 by ($0.012 × 3.99271) to get about 3,757 h/year. At 2,000 h/year the savings are worth only $95.83 today.",
 transfer:"In the buck converter lesson, use input power minus output power to estimate the loss at each load. Weight each saving by the hours spent at that load.",
 source:"NIST Handbook 135 · discount factors",url:"https://nvlpubs.nist.gov/nistpubs/hb/2022/NIST.HB.135e2022-upd1.pdf#page=55"
 },
 13:{
 title:"Which switch ports see the measurement?",
 intro:"A sensor on port 1 sends an Ethernet frame to a recorder on port 2. A laptop is on port 3. All three belong to one virtual LAN (VLAN). The sensor and recorder know each other’s hardware addresses, called MAC addresses. The switch starts with an empty table. It learns the source port, then looks up the destination. Assume all ports forward and flooding is allowed.",
 controls:["frame"],
 check:"If the recorder stays silent, does the switch learn its address?",
 answer:"No. It learns from the source address of each arriving frame. A destination address alone cannot tell the switch which port leads to that device. With the recorder still unknown, more sensor frames are flooded.",
 transfer:"The Power over Ethernet (PoE) lesson covers power delivery over the cable. A powered sensor can still fail to reach the recorder. Check the link, VLAN membership and forwarding table separately.",
 source:"Cisco · unicast flooding",url:"https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6000-series-switches/23563-143.html"
 },
 16:{
 title:"Can the task meet a 100 µs deadline?",
 intro:"A periodic task starts with i = 1. While i < n, it does one unit of work and doubles i. Assume no overflow, at most 6 µs per iteration and 18 µs for all other task work, including loop overhead. At most one interrupt can delay it. Include the interrupt’s entry and exit in its budget. Assume no other delays.",
 controls:["limit","delay"],
 check:"What changes when n rises from 1,024 to 1,025?",
 answer:"An extra iteration raises the task bound by 6 µs. At n = 1,024 the interrupt can consume at most 22 µs to guarantee the deadline. At 1,025 only 16 µs remain. A logarithmic growth rate alone cannot establish a time bound.",
 transfer:"For the debounce lesson, separate the interval between samples from the time the processor spends taking one sample.",
 source:"UC Berkeley · response time",url:"https://ptolemy.berkeley.edu/projects/chess/design/2012/lectures/EE249_13_RTOS.pdf#page=101",
 extra:'<a href="https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/ce8348ec64dce3841ced6a9d0c9e48f2_MIT6_006F11_rec01.pdf" target="_blank" rel="noopener noreferrer">MIT 6.006 · growth rates</a>'
 }
};
function costCase(hours){
 const annual=0.1*hours*0.12;
 const present=annual*(1-1.08**-5)/0.08;
 return {annual,present,net:present-180};
}
function timingCase(limit,delay){
 const n=Number(caseControls.limit.options[limit]);
 const count=Math.ceil(Math.log2(n)),task=18+6*count;
 return {n,count,task,bound:task+delay};
}
function budgetBar(value,target,max,unit,caption,marker){
 return '<div class="case-key"><span>'+caption+'</span><b>'+unit(target)+' '+marker+'</b></div>'+
 '<div class="case-scale" aria-hidden="true"><div style="width:'+(100*value/max)+'%"></div><i style="left:'+(100*target/max)+'%"></i></div>'+
 '<div class="case-axis" aria-hidden="true"><span>'+unit(0)+'</span><span>'+unit(max)+'</span></div>';
}
function caseResult(i){
 const {evidence,hours,frame,limit,delay}=state.caseValues;
 if(i===2){
 const [status,note,reason]=[
 ["Unverified","No 70 °C record located. Two verified passes.","Ask for the original log and check the serial number, procedure and date. A missing record cannot tell you whether someone ran the test."],
 ["Not run","70 °C run omitted. Two passes, one open requirement.","Correct the draft, notify the reviewer and arrange the missing run. The board has neither passed nor failed the hot test."],
 ["Pass on actual test date","70 °C pass recorded later. Keep the original gap in the revision history.","Assume a valid run now exists for the same board and procedure. Attach the dated evidence, revise the result and request review. Do not backdate the pass."]
 ][evidence];
 return '<strong>'+status+'</strong><p>Report entry · “'+note+'”</p><p>'+reason+'</p>';
 }
 if(i===3){
 const {annual,present,net}=costCase(hours);
 return '<strong>$'+Math.abs(net).toFixed(2)+(net>=0?' net saving':' shortfall')+' today</strong>'+
 '<p>0.100 kW × '+hours+' h × $0.12/kWh = $'+annual.toFixed(2)+' per year.</p>'+
 '<p>Each year’s saving is worth less today. The five-year factor is [1 − (1.08)⁻⁵] / 0.08 ≈ 3.99271. Multiplying gives $'+present.toFixed(2)+' in present savings.</p>'+
 budgetBar(present,180,400,x=>'$'+x,'Present savings','premium')+
 '<p>Subtract the $180 premium once, at purchase. The gold mark shows the upfront premium.</p>';
 }
 if(i===13){
 const [sent,ports,table,why]=[
 ["Sensor → recorder","2 and 3","Sensor → 1","The switch learns the sensor’s port. The recorder is unknown, so both other ports receive a copy. The laptop’s network interface normally discards the frame."],
 ["Recorder → sensor","1 only","Sensor → 1, recorder → 2","The reply teaches the switch where the recorder is. The sensor’s address already has an entry."],
 ["Sensor → recorder","2 only","Sensor → 1, recorder → 2","The switch looks up the destination within this VLAN. The laptop no longer receives a copy."],
 ["Sensor → recorder","2 and 3","Sensor → 1","After a long idle interval both entries have aged out. The sensor is learned again and the unknown destination is flooded."]
 ][frame];
 return '<strong>'+sent+'</strong><p>Outgoing ports · '+ports+'</p><p>Table after forwarding · '+table+'</p><p>'+why+'</p>';
 }
 const {n,count,task,bound}=timingCase(limit,delay);
 return '<strong>'+bound+' µs upper bound</strong><p>Iterations = ⌈log₂('+n+')⌉ = '+count+'. The ceiling brackets ⌈ ⌉ mean round up to a whole iteration.</p>'+
 '<p>'+count+' × 6 + 18 = '+task+' µs of task time. Add up to '+delay+' µs for the interrupt.</p>'+
 budgetBar(bound,100,130,x=>x+' µs','Response bound','deadline')+
 '<p>'+(bound<=100?'The bound meets the deadline with '+(100-bound)+' µs to spare under these assumptions.':'The bound exceeds the deadline by '+(bound-100)+' µs. You cannot guarantee the deadline from these bounds. A particular run may still finish on time.')+'</p>';
}
function workedCase(i){
 const c=feCases[i];
 if(!c)return "";
 return '<details class="application fe-case" data-case="'+i+'" '+(state.caseOpen===i?'open':'')+'><summary>Worked case · '+c.title+'</summary>'+
 '<p>'+c.intro+'</p>'+c.controls.map(caseInput).join("")+'<div class="case-result" role="status" aria-atomic="true">'+caseResult(i)+'</div>'+
 '<details class="case-check"><summary>'+c.check+'</summary><p>'+c.answer+'</p></details><p>'+c.transfer+'</p>'+
 '<a href="'+c.url+'" target="_blank" rel="noopener noreferrer">'+c.source+'</a>'+(c.extra?' · '+c.extra:'')+'</details>';
}
function adjustCase(control){
 const id=control.dataset.feControl,spec=caseControls[id];
 if(!spec||!feCases[state.fid]?.controls.includes(id))return;
 state.caseValues[id]=Number(control.value);
 if(!spec.options){
 control.style.setProperty("--pos",100*control.valueAsNumber/spec.max+"%");
 q("#read-"+id).textContent=withUnit(control.value,spec.unit);
 }
 q(".case-result").innerHTML=caseResult(state.fid);
}
function studyLinks(i){
 const more=i===7?'<details class="application"><summary>Worked example · Can one RC stage stop an alias?</summary><p>A 7 kHz, 1 V peak tone reaches an ideal sampler running at 10 kS/s. The samples also fit a 3 kHz tone with a different phase. After sampling, a digital filter cannot separate these two contributions at 3 kHz.</p><p>Place a 10 kΩ resistor in series before the sampler and 22 nF to ground at its input. With an ideal source and negligible loading, the cutoff is 1/(2πRC) ≈ 723 Hz. At 7 kHz the gain is 1/√(1 + (7000/723)²) ≈ 0.103. About 103 mV peak can still fold into the band.</p><p>For a 10 mV peak limit the permitted gain is 0.010, or −40 dB. This stage gives only about −19.8 dB. Specify the wanted passband and allowed loss before choosing a steeper filter or a higher sample rate.</p><p>See <a href="https://www.analog.com/media/en/training-seminars/tutorials/MT-002.pdf" target="_blank" rel="noopener noreferrer">Analog Devices MT-002 on sampling and aliasing</a>. The values above are a calculated example.</p></details>':"";
 return workedCase(i)+more+extraFE(i)+(relatedFE[i]?.length?'<section class="apply17"><h3>Related course lessons</h3>'+relatedFE[i].map(chapter).join("")+'</section>':"");
}
// Mapped to the numbered areas and lettered objectives in the linked NCEES PDFs.
// Each row is [skill, evidence type, scope or next step, course links, starter IDs].
// One exercise can support several objectives. Never convert counts into a readiness score.
const examChecked="2026-12-24";
const examTargets={
 "fe":{"name":"FE Electrical and Computer","short":"FE","effective":"July 2020","questions":110,"url":"https://ncees.org/wp-content/uploads/2022/09/FE-Electrical-and-Computer-CBT-specs.pdf","advice":"Start with math and circuit methods. Then work through logic design, networks and the computer topics. The FE quick checks sample each area once.",
  "groups":[
   ["Math for engineers","11–17",[
    ["Algebra and trigonometry","P","Resolve a sine crossing, choose the slope and wrap phase to the first valid edge.",["31.1","27.0"],""],
    ["Complex arithmetic","P","Divide complex impedances and check attenuation and phase delay.",["31.2","f1","27.0"],""],
    ["Counting and discrete structures","P","Count ordered and unordered tests, then subtract overlap using sets.",["31.3"],"count"],
    ["Coordinate geometry","P","Project onto a line and solve for zero, one or two intersections.",["31.4"],""],
    ["Calculus","P","Differentiate power, use partial derivatives and integrate a ramp. Find the best split of a current between two cables when the sum is fixed.",["31.5","1.3"],"lagrange"],
    ["Differential equations","P","Solve a forced first-order circuit and set a settling deadline. Solve a second-order circuit and turn a transform with two poles back into a voltage over time.",["31.6","31.12","8.10"],""],
    ["Linear systems of equations","P","Eliminate a variable, test rank and use eigenvectors to assess calibration sensitivity.",["31.7"],"nodes"],
    ["Vector calculus","P","Apply dot and cross products, divergence, curl and flux to a current sheet. Find a field in three directions from its potential.",["31.8"],"gradient"]
   ]],
   ["Data and probability","4–6",[
    ["Descriptive statistics","P","Compute a mean and sample standard deviation from raw readings, then judge a test limit. Compare the spread and the average of a process with its limits.",["31.9","31.18","11.15"],"cpk"],
    ["Probability models","P","Bound a failure rate, read a normal tail and reverse a conditional probability.",["31.9","31.18"],"retry"],
    ["Expected value","P","Weight the tester run times, then vary the probability of a retry.",["f2"],""]
   ]],
   ["Professional decisions","4–6",[
    ["Ethics and disclosure","P","Decide what to do with an unverified test report. Review model rules separately.",["f3"],""],
    ["Intellectual property","P","Tell patents, copyright, trademarks and trade secrets apart and check filing dates after a public demo.",["10.15"],""],
    ["Safe practice","P","Find a working distance from a radiation limit and the touch voltage of a faulted machine. Study electrical hazards. Find the section of a safety data sheet that names the exposure limits and the protective equipment.",["27.34","27.14","27.19"],"dose","sds"]
   ]],
   ["Cost and risk","5–8",[
    ["Discounting cash flows","P","Check present value and discounted recurring savings. Discount savings that arrive at uneven times.",["f4"],"cash"],
    ["Cost estimates","P","Find the hours for the fourth unit of a product, then price labor and overhead. Compare lifetime volumes and cost drivers. Give an estimate as a range.",["11.3"],"learn","range"],
    ["Project risk","P","Find the expected cost of a list of risks. Use failure and trade studies to build the list. Check that each risk has a plan and one person who watches it.",["11.12","11.16"],"risk","register"],
    ["Economic decisions","P","Test the converter premium against savings. Choose between two projects when only one can be taken.",["f4","11.3"],"exclusive"]
   ]],
   ["Electrical materials","4–6",[
    ["Carrier motion and junctions","P","Find drift and diffusion currents, then read the barrier and the empty region from a band diagram. Find how fast tunneling falls with the thickness of a barrier.",["4.4","4.1","6.1"],"tunnel"],
    ["Electrical and magnetic properties","P","Scale conductor resistance. Find the current that saturates a ring core (22.3, exercise 4), the field that an air gap can hold (31.11) and the field just inside glass (31.15).",["f5","29.2","22.3","31.11","31.15"],""],
    ["Thermal properties","P","Calculate a temperature rise. Find how much more a board grows than the part soldered onto it, and how the length and the material change this.",["10.7","10.13"],"expand"]
   ]],
   ["DC and sinusoidal networks","11–17",[
    ["Kirchhoff laws","P","Balance the currents at a shared node, then check the loop voltages.",["31.10"],"nodes"],
    ["Series and parallel equivalents","P","Check a voltage divider. Repeat with a finite parallel load.",["f6","5.5"],""],
    ["Equivalent sources","P","Replace two supplies with one source, then check the short-circuit current.",["31.10"],"source"],
    ["Node and mesh methods","P","Solve one circuit with a node equation and with loop currents. Solve a node with a dependent source.",["31.10"],"nodes","depend"],
    ["Waveform quantities","P","Use RMS and phase. Integrate a piecewise waveform next.",["27.0","10.1"],""],
    ["Phasors","P","Compare current angle and real power. Construct the complex sum of two currents.",["27.0","27.1"],""],
    ["Impedance","P","Predict reflections and matching. Reduce a load of series and parallel parts to one impedance.",["21.1","21.6"],"zmix"]
   ]],
   ["Linear response","5–8",[
    ["Transient and frequency response","P","Connect a time constant to bandwidth and settling.",["f7","3.3","8.5"],""],
    ["Resonance","P","Compute LC resonance. Distinguish the loaded peak from natural frequency.",["9.1","25.16"],""],
    ["Laplace methods","P","Solve a circuit with a start value by partial fractions. The PLL lesson uses the s domain in a loop.",["31.12","8.1"],""],
    ["Transfer functions","P","Find loop gain or pole locations. Derive a transfer function from a circuit next.",["3.1","3.10"],""]
   ]],
   ["Signal processing","5–8",[
    ["Sampling and folding","P","Predict the observed alias and check attenuation before sampling.",["f8","17.9"],""],
    ["Continuous-time filters","P","Calculate cutoff and compare filter order with rejection.",["2.3","17.9"],""],
    ["Discrete filtering","P","Trace a recurrence and find where its poles make it unstable. Then find its frequency response from z. Find the output of a filter from its answer to one sample.",["3.13","31.14","31.17"],"filter"]
   ]],
   ["Electronics","7–11",[
    ["Discrete devices","P","Check operating point and small-signal gain. Turn a thyristor on with a pulse and see what turns it off.",["5.5","6.8","4.2","13.16"],""],
    ["Amplifier stages","P","Work common-emitter and differential gain problems.",["5.6","5.11"],""],
    ["Operational amplifiers","P","Calculate ideal gain and account for input errors.",["f9","1.2","1.5"],""],
    ["Instrumentation","P","Follow a sensor through conditioning and conversion.",["18.7","25.15"],""],
    ["Power conversion","P","Test ripple and converter balances. Find the average voltage of a thyristor bridge from its firing angle.",["13.2","12.6","13.16"],""]
   ]],
   ["Electrical power","8–12",[
    ["Real and reactive power","P","Convert line quantities to balanced three-phase power.",["f10","27.0","27.1"],""],
    ["Distribution and transmission","P","Estimate feeder drop and explain voltage support. Find the extra loss of unequal phase currents.",["27.10","27.5","27.36"],""],
    ["Transformer behavior","P","Check impedance and winding connections. Find how large a load looks to the source when a transformer is in between.",["27.3","27.33"],"reflect"],
    ["Motors and generators","P","Calculate induction motor slip and starting torque, then study generator dynamics. Follow the power of a motor to its shaft and find the heat in the rotor. Find the current and the speed of a DC machine from its back voltage (back EMF).",["27.25","27.6","27.37","27.41"],"slip"]
   ]],
   ["Fields and waves","4–6",[
    ["Static electric and magnetic fields","P","Find the force between two currents, the field of simple charges and the voltage an air gap can hold.",["31.11"],""],
    ["Time-varying fields","P","Go from two of Maxwell’s equations to a plane wave. Connect it to antennas and return paths.",["31.15","21.11","29.1"],""],
    ["Transmission lines","P","Compute a reflection and relate it to a mismatch.",["f11","21.6"],""]
   ]],
   ["Feedback and control","6–9",[
    ["Block reduction","P","Work a feedback loop. Put a feedforward path beside it and reduce a diagram with several loops.",["3.1","3.2","3.14"],""],
    ["Bode response","P","Place poles and zeros and read crossover.",["3.3","3.4"],""],
    ["Stability","P","Check encirclements and pole motion with changing gain.",["3.9","3.10"],""],
    ["Controller performance","P","Estimate error and overshoot. Find the error that a proportional loop leaves and remove it with an integral part. Find the natural frequency that a settling time demands.",["f12","3.15","3.4"],"settle"]
   ]],
   ["Communications","5–8",[
    ["Modulation and detection","P","Find AM sidebands and relate them to multiplication. Find the bandwidth of an FM signal and see how a receiver gets the sound back. Find the bit rate of voices sent as numbers (PCM).",["f13","2.13","21.16"],"pcm"],
    ["Fourier analysis","P","Find the harmonics of a pulse train and use transform pairs. Compare with measured spectra.",["31.13","22.5","22.6"],""],
    ["Multiplexing","P","Compute the bit rate of a time-division frame. Compare separation by frequency, time and code.",["21.13"],""],
    ["Digital signaling","P","See how noise turns into symbol errors, then compare the bits per symbol with the Shannon limit.",["21.13"],"qam"]
   ]],
   ["Computer networks","4–6",[
    ["Ethernet switching and routing","P","Trace switch learning, then decide whether two addresses need a router. Forward a packet by the longest matching prefix.",["f14","32.11"],"prefix"],
    ["Network topology","P","Compare star, line, ring and mesh when one cable breaks.",["32.11"],"ring"],
    ["Network scope","P","Distinguish a local network, a wide-area link and an internetwork. Find the link that sets the pace.",["32.11"],"wan"],
    ["Protocol layers","P","Name the layer that makes a decision and count what each layer adds to a frame.",["32.11"],"layers"],
    ["Detection and prevention","P","Separate traffic filtering from monitoring and find the share of alerts that are real. Find the traces of an attack that never show on the network.",["32.11"],"alerts","sensor"],
    ["Security goals","P","Name the goal that an event breaks. Compare how an office and a plant rank the three goals. Keep a scan and a penetration test inside the written permission. Sort the findings of a vulnerability scan and see which check on a web form counts.",["32.11"],"goals","scope","vscan","webform"]
   ]],
   ["Digital systems","8–12",[
    ["Radices and signed numbers","P","Decode a two’s complement register in binary and hexadecimal, then set its fractional precision.",["32.1"],"signed"],
    ["Boolean expressions","P","Compare all eight input combinations and prove a polarity change with De Morgan’s laws.",["32.2"],"logic"],
    ["Gate-level circuits","P","Trace a full adder through four stages and diagnose overflow.",["32.3","6.10","19.1"],""],
    ["Logic minimization","P","Group edge cells, find a product of sums and eliminate a static hazard.",["32.4"],"logic"],
    ["Registers and counters","P","Trace a synchronous modulo counter, reset priority and recovery from unused states.",["32.5","9.10","9.4"],""],
    ["Programmable logic","P","Program an FPGA lookup table and check a Verilog voter against every input.",["32.6"],""],
    ["Finite-state design","P","Derive a Mealy detector, preserve overlaps and compare with a Moore design.",["32.7"],"states"],
    ["Timing and hazards","P","Compute setup and hold margins with clock skew. Test a static hazard separately.",["32.8","f15","9.10","20.2"],""]
   ]],
   ["Computer systems","5–8",[
    ["Processor operation","P","Follow a load instruction through the processor, split a constant across two instructions and set a peripheral timer. Compare three ways to find a number in memory: its full address, a register plus an offset and a distance from the program counter.",["32.21","32.22","timer"],"pcrel"],
    ["Memory and addressing","P","Count byte locations, then average the hit and miss times of a cache. Find the time of a random read from a hard disk.",["f16","32.13"],"disk"],
    ["Interfacing","P","Calculate GPIO load and bus timing. Change two bits of a device register.",["20.1","19.4","timer","32.19"],"mmio"]
   ]],
   ["Software for EE","4–6",[
    ["Algorithm cost","P","Count doubling-loop iterations, then scale a run time to ten times the data. Compare sorting costs next.",["f17","32.13"],""],
    ["Data structures","P","Size a ring buffer for the longest gap, then choose an array, a tree or a hash table by its search cost.",["32.16"],""],
    ["Implementation","P","Trace a loop against a deadline. Count the calls of a function that calls itself. Count the values of a range with both ends, and see which of them to test.",["f17","timer"],"recurse","bounds"]
   ]]
  ]},
 "power":{"name":"PE Power","short":"Power","effective":"October 2025","questions":80,"url":"https://ncees.org/wp-content/uploads/2025/04/PE-Electrical_Power_Oct_2025.pdf","advice":"Start with electrical safety. The grid lessons go further on faults and coordination than on the electrical code and on test methods.",
  "groups":[
   ["Measurements","6–9",[
    ["Instrument transformers and meters","P","Refer impedance to secondary ohms and check scaling. Find the voltage that a current transformer must deliver, and turn a meter reading into energy for the bill.",["27.8","27.24","27.9"],"burden","meter"],
    ["Insulation condition tests","P","Correct a reading to one temperature, then compare it with last year.",["27.28"],""],
    ["Electrode resistance tests","P","Find the flat part of a fall-of-potential curve and recognize when there is none.",["27.28"],""]
   ]],
   ["Utility and facility applications","8–12",[
    ["Lightning protection","P","Use the rolling sphere to find how far one mast protects a roof, and compare the older cone rule. Find the protected height in the middle of four masts. Relate shielding and insulation levels.",["27.35","27.17","27.9"],"masts"],
    ["Surge protection","P","Compute arrester margin. Separate station insulation coordination from board surge tests.",["27.9","22.4"],""],
    ["Lighting","P","Find the mean light on a work plane, then count lights with the utilization and light loss factors.",["27.29"],"light"],
    ["Demand and energy","P","Tell interval demand from energy, then apply a ratchet, a power factor charge and the load, demand and diversity factors.",["27.30"],"demand"],
    ["Grounding and bonding","P","Find the touch voltage and the body current of a faulted machine, and see why a ground rod alone is not enough. Study station ground grids. Find the breaker that sets the size of a shared grounding wire. The size tables of the code are not copied here.",["27.34","27.9","27.28"],"shared"]
   ]],
   ["Electrical safety","10–15",[
    ["Installation rules","P","Check a solar string and a feeder conductor, size a breaker for a load that stays on, then find each rule by section.",["27.27"],"breaker"],
    ["Classified areas","P","Check a fixture against the division, the gas or dust group and the ignition temperature.",["27.26"],"gas"],
    ["Special occupancies","P","Find the emergency system rules, keep that wiring separate and size a battery. Check the start of a hospital generator and measure the way to a pool. Then find both topics in the 2020 code.",["27.27"],"battery","start","cord"],
    ["Shock and thermal hazards","P","Find the body current from a touch voltage and see why the time limit is not a safe time. Scale the heat of an arc with the clearing time. Find the distance to an overhead line. The exam supplies the 2021 edition of NFPA 70E, the US standard for electrical safety at work. Take the values for the exam from there.",["27.34","27.14","27.19"],"arc","line"]
   ]],
   ["Circuit calculations","10–15",[
    ["Three-phase networks","P","Solve a balanced load. Find a voltage unbalance and the neutral current of harmonics. Find the neutral current of three unequal loads.",["f10","27.1","27.32","27.36"],"unbal"],
    ["Sequence networks","P","Calculate a ground fault. Compare line-to-line faults and grounding assumptions.",["27.4"],""],
    ["Per-unit quantities","P","Calculate base current, then move transformer impedance to a common base.",["27.1","27.3"],""],
    ["Phasor diagrams","P","Go from line-to-neutral to line-to-line voltages, then read voltages as distances in a diagram.",["27.31","27.0","27.3"],""],
    ["Single-phase AC","P","Resolve apparent power into real and reactive parts.",["27.0"],""],
    ["DC network analysis","P","Solve node voltages and check them with loop currents. Solve a node with a dependent source.",["31.10"],"nodes","depend"]
   ]],
   ["Conversion and control hardware","5–8",[
    ["Conversion and drives","P","Work DC conversion and inverter loss examples. See how a drive sets the speed of an AC motor with frequency and voltage. Find the reactive power that an inverter on the grid has left.",["13.2","26.1","27.22","27.39","27.25","27.6"],"invq"],
    ["Relay and ladder logic","P","Trace a seal-in rung, test a lost interlock and calculate output delay. Compare a protective command.",["32.9","27.8","27.24"],""]
   ]],
   ["Machines","5–8",[
    ["Motor and generator types","P","Calculate slip and starting torque. Split the power of a motor into heat and motion. Compare excitation and speed across machine types next.",["27.25","27.41"],"slip"],
    ["Starting a motor","P","Compare supply dip, starting demand and torque for four ways to start a motor.",["27.25"],""]
   ]],
   ["Power equipment","8–12",[
    ["Transformers","P","Use nameplate impedance and explain parallel load division.",["27.3"],""],
    ["Shunt capacitors","P","Calculate compensation at one operating point. Find the harmonic that a capacitor bank amplifies and the voltage rise when it is switched on. Find how fast the voltage swings right after the switching and how high the first current peak is.",["27.10","27.20","27.0","31.12"],"reson","vrise","surge","inrush"],
    ["Storage","P","Compare pack voltage, energy and power. Find the usable energy of an ultracapacitor bank and the energy that a grid battery takes for a full charge.",["15.7","25.2"],"ultracap","duration"],
    ["Renewable sources","P","Calculate PV operating power. Find how the power of a wind turbine changes with the wind speed, and the reactive power that an inverter has left.",["25.11","27.12"],"wind","invq"],
    ["Equipment testing","P","Turn two transformer tests into losses, impedance and the best load. Find the phase shift from voltmeter readings. Compare a turns ratio and a winding resistance with the factory values. Compare two insulation tests of a motor. Read the gases in an oil sample against a table from 1991. Find the reactance of a generator from two tests. Study commissioning evidence. Read an oil report, and find the temperature at which oil reaches a limit for its water when it cools down.",["27.33","27.40","27.31","27.28","27.24","27.3"],"ttr","windres","gases","wetoil","xsync"]
   ]],
   ["Network studies","8–12",[
    ["Feeder drop","P","Trace load and impedance in the feeder model. Find the voltage drop with two loads of different power factor.",["27.10"],"mixdrop"],
    ["Voltage support","P","Explain reactive support at a weak bus. Count the steps that a voltage regulator takes to bring the voltage into the band that is set.",["27.5","27.10"],"taps"],
    ["Power factor","P","Calculate the compensation required for a specified displacement factor.",["27.10"],"kvar"],
    ["Power quality","P","Find the distortion and the neutral current from the harmonics of a load, the voltage unbalance at a motor and the dip when a large motor starts. Distinguish displacement and distortion. Check the harmonic currents of a plant against IEEE 519, a standard with limits for them, in its edition of 1992.",["27.32","27.0","13.8","27.25"],"unbal","tdd"],
    ["Short-circuit current","P","Compare three-phase duty with sequence-network faults.",["27.3","27.4"],""],
    ["Winding connections","P","Find the clock number of an unknown transformer. Trace the phase shift and the zero-sequence path.",["27.31","27.3"],""],
    ["Load flow","P","Compute a lossless transfer and screen contingencies. Take the first step of a load flow, also called a power flow, and find the reactive power that a generator needs to hold its voltage. A computer program solves larger networks.",["27.5","27.22"],"flow","qlim"],
    ["Stability","P","Check the initial frequency slope. Find the longest fault after which a generator stays in step.",["27.6","27.38","27.22"],""]
   ]],
   ["System protection","10–15",[
    ["Overcurrent","P","Check pickup and time curves against load and fault range.",["27.7","27.23"],""],
    ["Protective relays","P","Calculate distance reach and assess differential restraint and pilot logic.",["27.8","27.23"],""],
    ["Fault-interrupting devices","P","Find the fault current behind a transformer and compare it with an interrupting rating. Compare breakers, fuses and reclosers. Pick the fuse that fits a circuit.",["27.3","27.9","27.10"],"duty","fuse"],
    ["Coordination","P","Check grading over a current range. Find how long a backup relay must wait if both relays have tolerances. Check three relays in a row, each pair at its own largest fault current.",["27.7","27.23"],"grade","tiers"]
   ]]
  ]},
 "ecc":{"name":"PE Electronics, Controls, and Communications","short":"Electronics","effective":"April 2026","questions":85,"url":"https://ncees.org/wp-content/uploads/2025/10/PE-Electrical_ECC_April_2026.pdf","advice":"Use the circuit and feedback problems first. Give extra time to communication systems, digital control and electromagnetic exposure.",
  "groups":[
   ["Circuit design and analysis","10–15",[
    ["Passive and active parts","P","Choose bias and filter components under explicit assumptions.",["2.3","5.5"],""],
    ["DC equivalents","P","Reduce two supplies to one source, then repeat with a dependent source.",["31.10"],"source"],
    ["AC circuits","P","Work impedance and phasor problems. Solve an AC network with two nodes.",["21.1","27.0"],"acnode"],
    ["Transients","P","Check settling and startup against initial conditions.",["8.5","14.8"],""],
    ["Batteries","P","Estimate capacity and runtime under a specified load.",["15.7","18.1"],""]
   ]],
   ["Measurement systems","5–8",[
    ["Transducers","P","Measure a bridge or temperature sensor and account for excitation.",["18.3","18.7"],""],
    ["Operational amplifiers","P","Choose gain and estimate input-referred errors.",["2.2","1.5"],""],
    ["Instrument design","P","Work through acquisition and conversion. Combine three sources of error into the uncertainty of a calibration. Take the spread of a meter out of a result.",["25.15","26.6","31.18"],"uncert"]
   ]],
   ["Safety and reliability","5–8",[
    ["Failure limits","P","Check a transient against device ratings and protection limits.",["6.16","24.2"],""],
    ["Field exposure","P","Calculate the power density near an antenna and add the shares of several transmitters. EMC limits answer a different question.",["21.15"],""],
    ["Electrical protection","P","Find the creepage that decides an isolation barrier. Study insulation and measurement categories. Find a clearance from the surge voltage and follow a surge to its return path.",["29.4","27.19","22.4"],"creep"],
    ["Reliability","P","Use failure rates and tolerances. Find what three voting units gain. Find how many hours per year a machine is out of order.",["11.12","11.15"],"tmr","repair"]
   ]],
   ["Signal processing","5–8",[
    ["Sampling","P","Locate folded frequency and calculate prefilter rejection.",["f8","17.9"],""],
    ["Transforms","P","Convert between Fourier, Laplace and z, then turn an analog filter into code. Find the frequency spacing of a discrete Fourier transform and see what happens to a tone between two of its frequencies.",["31.14","31.13","31.12","3.3","31.16"],""],
    ["Conversion","P","Calculate converter resolution and quantization limits.",["17.1","17.2"],""],
    ["Digital and analog filtering","P","Step through a recursive filter, then compare it with an analog design.",["3.13","2.3"],"filter"],
    ["Signal chain design","P","Budget bandwidth and acquisition. Find what a filter must remove before a program drops samples.",["17.9","26.6"],"decim"]
   ]],
   ["Digital systems","7–11",[
    ["Combinational functions","P","Compare full-adder paths and check a static hazard on a minimized function.",["32.3","32.4"],"logic"],
    ["Sequential logic","P","Derive counter behavior and detector equations. Verify reset and overlapping input sequences.",["32.5","32.7"],"states"],
    ["Logic devices","P","Map a voter into a lookup table, then check logic margins and switching energy.",["32.6","19.1","6.10"],""],
    ["Programmable controllers","P","Trace PLC input sampling, command memory and the output update. Compare an FPGA implementation and a timer.",["32.9","32.6","timer","18.5"],""]
   ]],
   ["Fields and optical links","5–8",[
    ["Material parameters","P","Find the speed, the wave impedance and the reflection at a boundary from the material data.",["31.15","29.2","27.17"],""],
    ["Wave propagation","P","Calculate wavelength and compare line loss. Find the reflection at a boundary and the loss of a tilted antenna.",["21.11","30.1","31.15"],"polar"],
    ["Compatibility","P","Test shielding, return paths and surge assumptions.",["22.4","22.6","14.3"],""],
    ["Lines and waveguides","P","Check mismatch and shielding apertures. Find the cutoff frequency of a rectangular waveguide and count the wave patterns that travel at a given frequency.",["21.6","22.1"],"guide","modes"],
    ["Antenna systems","P","Calculate wavelength and sensitivity. Combine gain, range and polarization losses.",["21.11","21.7"],""],
    ["Optical links","P","Close a fiber power budget, then check dispersion and receiver overload.",["21.14"],"fiber"]
   ]],
   ["Electronic hardware","6–9",[
    ["Semiconductor devices","P","Predict bias and gain. Compare small- and large-signal operation.",["5.5","6.8","4.2"],""],
    ["Supply conversion","P","Check ripple and duty at operating limits.",["13.2","14.4"],""],
    ["Power amplification","P","Calculate load drive, compression and dissipation.",["16.8","21.3"],""]
   ]],
   ["Circuit behavior","7–11",[
    ["Device models","P","Relate a bias point to incremental parameters and model limits.",["5.1","6.1"],""],
    ["Networks and filters","P","Select a pole or matching network and check the load.",["2.3","21.5"],""],
    ["Nonlinearity","P","Work comparator hysteresis and nonlinear transfer problems.",["2.4","2.6"],""],
    ["Frequency response","P","Locate poles and compare exact and asymptotic response.",["5.15","3.3"],""],
    ["Time-domain response","P","Calculate a settling or switching interval.",["8.5","6.12"],""],
    ["Dissipation","P","Translate loss into a temperature rise and test assumptions.",["10.7","6.17"],""]
   ]],
   ["Feedback systems","8–12",[
    ["Signal paths","P","Reduce feedback and check signs. Reduce a signal-flow graph with three loops.",["3.1","3.2","3.14"],""],
    ["Characteristic roots","P","Relate the closed-loop equation to the locus of poles.",["3.10"],""],
    ["Frequency-domain control","P","Check margins and crossover for a loop.",["3.3","3.4"],""],
    ["Time response","P","Estimate overshoot from damping and find the settling time.",["3.4","11.7"],"settle"],
    ["Stability tests","P","Practice Nyquist and root locus. Find the phase that a delay costs, and use the Routh test to find the gain limit of a loop.",["3.9","3.10","3.13"],"routh"],
    ["Digital control","P","Turn sampling delay into lost phase margin and find when a loop leaves the unit circle. Write a controller as a difference equation and stop its integrator from winding up.",["3.13","13.14","26.8","31.14"],""]
   ]],
   ["Modulation","4–6",[
    ["Analog modulation","P","Calculate AM sidebands. Find the bandwidth of an FM signal and of a phase-modulated one.",["f13","2.13","21.16"],""],
    ["Digital modulation","P","Count bits per symbol and relate noise to symbol errors. Find how far noise may turn the angle of a symbol.",["21.13"],"qam","psk"]
   ]],
   ["Noise and interference","4–6",[
    ["Noise budgets","P","Compare noise density, noise figure and quantization limits.",["21.7","17.2"],""],
    ["Interference","P","Diagnose an interferer and compute mixing products.",["23.10","21.8"],""],
    ["Error control","P","Repair one flipped bit, then use the distance to separate detection from correction.",["32.12"],"code"]
   ]],
   ["Communication systems","4–6",[
    ["Wired channels","P","Work line and channel budgets. Find how long a file takes over the slowest link of a path.",["20.5","30.5","32.11"],"wan"],
    ["Wireless channels","P","Check receiver architecture and antenna length. Find how often a fading signal is too weak.",["21.10","21.11"],"fade"],
    ["Channel access","P","Size a time-slot frame and compare it with frequency and code sharing. Find how much gets through when stations send at random, and how much data many colors of light carry in one fiber.",["21.13","21.14"],"aloha","waves"],
    ["Traffic capacity","P","Turn call arrivals into offered load and a blocking probability. Find the average time of a packet in a queue.",["21.13"],"erlang","queue"]
   ]]
  ]},
 "computer":{"name":"PE Computer Engineering","short":"Computer","effective":"October 2025","questions":85,"url":"https://ncees.org/wp-content/uploads/2025/01/FINAL_PE-Electrical_Computer_Oct_2025.pdf","advice":"Start with architecture and network design. Board interfaces are a strength.",
  "groups":[
   ["Data formats","7–11",[
    ["Binary values","P","Decode an eight-bit signed fixed-point register. See how a floating-point number rounds a value and when an addition gets lost.",["32.1","32.26"],"signed"],
    ["Character sets","P","Compare byte counts in ASCII and UTF-8 and recognize a wrong decoding.",["32.12"],"utf8"],
    ["Data encoding","P","Turn a Gray code back into a number. Read decimal digits that are stored in binary. Compare signals with two, three and four levels.",["30.2","9.10"],"gray","bcd"],
    ["Detecting and correcting errors","P","Build a Hamming codeword, locate a flipped bit and divide a message by a CRC pattern.",["32.12"],"code"],
    ["Compression","P","Find the average length of a prefix code and compare it with the entropy.",["32.12"],""]
   ]],
   ["Computer architecture","12–18",[
    ["Processor organization","P","Follow a load instruction through registers, adder and memory, and split a constant across two instructions. Trace a register write. Follow who drives a shared bus and budget the current of a sleep state.",["32.21","32.22","timer","19.4","20.11","18.1"],""],
    ["Embedded interfaces","P","Program a peripheral and budget interface timing. Change two bits of a device register. Recover from a hung program, a sagging supply and a stuck bus.",["timer","20.1","9.12","23.3","20.13"],"mmio"],
    ["System architecture","P","Find the yearly downtime of a service with one doubled part. Start with platform power and reliability. Find how far extra processors can speed up one job. Find how many servers of a cloud service may fail.",["25.5","11.12","32.17"],"avail","quorum"],
    ["Memory hierarchy","P","Average the hit and miss times and see why loop order matters. Split an address for a cache, translate it to real memory and compare four ways to arrange disks.",["32.13","32.14","32.25"],"cache","tagbits"],
    ["Execution performance","P","Compute a run time from an instruction mix, then find the limit of extra cores.",["32.17"],"cpi"]
   ]],
   ["System software","9–14",[
    ["Operating systems","P","Translate a program address to real memory, find the cost of a page fault and follow one read through a device driver. Find the time of one read from a hard disk.",["32.14","32.19","32.13"],"disk"],
    ["Real-time tasks","P","Find the worst finish time of a preempted task and set priorities by period. Find how long a shared lock can hold up the highest task.",["32.13","32.28"],"schedule","block"],
    ["Virtual machines and containers","P","Compare what containers and virtual machines share, and what happens at a memory limit.",["32.14"],""],
    ["Interrupts and exceptions","P","Count the cycles of three interrupts in a row. Bound one interrupt and find the load of many. Find the delay when interrupts are turned off for a while. Find where a fault handler reads the address of the instruction that failed.",["32.19","32.22","32.28","32.14","f17","timer"],"chain","mask","stacked"],
    ["Firmware","P","Read the reset vector, divide the RAM and hand over from a bootloader. Configure a peripheral and study watchdogs. See how a PC starts with BIOS or UEFI, and find the size limit of the old partition table.",["32.22","timer","9.12"],"mbr"]
   ]],
   ["Software development","8–12",[
    ["Design methods","P","Find how likely it is that a design with three voting channels works. Relate a requirement to state behavior. Count the connections that layers allow in a program.",["11.16","15.6","32.7"],"tmr","modules"],
    ["Software quality","P","Choose the tests to repeat after a change and see what a coverage score can miss. Plan the meetings of a code inspection. Use fault isolation and acceptance evidence.",["32.24","24.10","27.24"],"regress","inspect"],
    ["Algorithms and synchronization","P","Trace a loop and share a ring buffer with an interrupt. Hand data across two clocks and keep the order of steps that makes a shared buffer safe. Find how long the window is in which a shared counter loses counts.",["f17","32.16","32.28","9.10"],"lost"],
    ["Development tools","P","Read a size report, walk down a call stack and judge a static analysis warning.",["32.18"],""],
    ["Machine learning","P","Read a confusion matrix, choose a threshold and split the data. Find the memory, time and power of a network on a small chip.",["32.15","32.20"],""]
   ]],
   ["Digital design","8–12",[
    ["Memory devices","P","Find the data rate of a DRAM, its refresh interval and what a flash write can change. Count addresses. Find when the data of a static RAM is valid.",["32.23","f16"],"access"],
    ["Standard logic blocks","P","Build a ripple adder and a modulo counter. Read the output of a priority encoder when two requests come at once, and the four flags of an arithmetic logic unit.",["32.3","32.5"],"encode","flags"],
    ["Custom and programmable logic","P","Program a lookup table and trace a PLC scan. Find the highest clock frequency from the timing report of a routed FPGA design.",["32.6","32.9","32.8"],"fmax"],
    ["Logic functions and buses","P","Prove an enable function, then repair a static hazard in a multiplexer. Find the gap when a shared bus changes its driver and the current when two outputs fight.",["32.2","32.4","20.11","20.12","19.7"],"logic"],
    ["Synchronous and asynchronous logic","P","Work through synchronous state, overlapping sequences and a combinational hazard. Find the races in a circuit without a clock. Follow one complete design of such a circuit, from the table of states to the checked equations.",["32.5","32.7","32.4","32.27","9.10","20.12"],"race"],
    ["Testability","P","Budget scan clock cycles, compare built-in test and distinguish modeled fault coverage from outgoing quality.",["32.10"],""],
    ["Digital system integration","P","Check a timing budget between two chips. Study FPGA supply and bus handoff. Use an assertion to check how two parts of a chip work together.",["9.8","18.5","20.11","32.24"],"budget","assert"]
   ]],
   ["Digital hardware","8–12",[
    ["Semiconductor fundamentals","P","Relate device operation to inverter behavior.",["6.1","6.10"],""],
    ["Operating margins","P","Check drive, loading and noise limits. Find the temperature inside a chip from its power. Check the timing of a path with the delays for the full temperature range.",["19.1","19.4","10.7"],"derate"],
    ["Interfacing measurements","P","Size a signal path and estimate conversion error.",["17.2","18.7"],""],
    ["Hardware implementation","P","Compare CMOS switching and differential buses. Find the voltage swing of current-mode logic.",["6.10","20.9","20.6","5.31"],"steer"],
    ["Timing and synchronization","P","Compute setup and hold with skew, then choose a clock crossing method. Find how long a handshake between two clocks takes.",["32.8","9.10","f15","20.2"],"shake"]
   ]],
   ["Networked systems","11–17",[
    ["Network engineering","P","Trace switching, read a prefix and find the payload rate. Find what one broken cable cuts off and how long a file takes over the slowest link. Pick the longest matching route, plan the links of an office network and plan the speed test of a switch.",["32.11","f14","27.24"],"ring","wan","prefix","uplink","bench"],
    ["Defensive system design","P","Separate a plant network, limit access, watch it and plan recovery. Find how long a guessing attack takes, what a network sensor misses and what a scan report leaves to do.",["32.11"],"lockout","sensor","vscan"]
   ]],
   ["Quality processes","7–11",[
    ["Requirements","P","Turn requirements into acceptance criteria and rank design options.",["11.16"],""],
    ["Test planning and reviews","P","Find what a review saves in a test plan. Build a test matrix with conditions, expected values and owners.",["27.24","24.14","32.24"],"matrix"],
    ["Verification and validation","P","Count the tests for three kinds of coverage and separate verification from validation. Trace measurements to requirements. Count the failures of an assertion.",["32.24","limit","11.16","27.24"],"assert"]
   ]]
  ]}
};
// Each original problem is [title, question, unit, answer, absolute tolerance, hint, solution, source, URL].
const examProblems={
 "vscan":["What a scan report leaves to do","A vulnerability scan compares each machine with a list of known weak points, such as old versions of a program. A scan of an office network reports 20 findings. The team checks each one. 5 are false alarms, because the scan misread the version. 9 of the real findings are in the same program, and one update fixes them all. Every other real finding needs its own fix. How many fixes does the team have to plan?","fixes",7,0,"Take the false alarms away first. How often does the shared update count?","20 − 5 = 15 findings are real. One update fixes 9 of them. The other 6 need one fix each. 1 + 6 = 7 fixes. If you plan one fix for every real finding, you get 15. A scan works from a list and can misread a machine, so a person has to check its report. The guide below warns that such scans can raise many false alarms. Like every other test, a scan needs the written permission of the owner.","NIST SP 800-115 · Technical guide to information security testing and assessment","https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf"],
 "webform":["Which check counts on a web form?","A web form has 6 fields. A script in the browser checks all 6 before it sends them. The server checks only 4 of them again. A sender can skip the browser and send any text straight to the server. How many fields accept any text from such a sender?","fields",2,0,"Which of the two checks can the sender not avoid?","Two. The sender controls the browser, so the check in it can be left out. Only the 4 checks on the server always run. 6 − 4 = 2 fields accept any text. The cure is to repeat every check on the server. The check in the browser is still useful, because it shows an honest user a typing error at once. A test of a web site looks for such gaps, and it needs the written permission of the owner.","OWASP · Input validation cheat sheet","https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"],
 "burden":["Can the current transformer drive its relay?","A current transformer (CT) gives a protection relay a small copy of a large current. Its ratio is 600:5 A. A fault, here a short circuit, sends 12,000 A through the primary side. The relay has 0.5 Ω. Two wires connect the CT to the relay, and each has 0.4 Ω. Which voltage must the CT deliver at its terminals?","V",130,0.01,"Find the secondary current first. Through which parts does it flow on its way out and back?","The secondary current is 12,000 × 5 / 600 = 100 A. It flows through one wire, the relay and the other wire: 0.4 + 0.5 + 0.4 = 1.3 Ω. This load on the CT is called its burden. The voltage is 100 × 1.3 = 130 V. With only one wire you would get 90 V. A CT of class C200 can deliver 200 V at 20 times its rated secondary current, which is 100 A here, with an error of at most 10%. So a C200 is enough and a C100 is not. This checks the steady AC part of the fault current only. The DC part at the start of a fault can need a much larger CT.","Schneider Electric · The C class of a current transformer","https://www.se.com/us/en/faqs/FA103732/"],
 "meter":["From the meter reading to the bill","The meter of a factory does not see the full voltage and current. A voltage transformer of 7,200:120 V and current transformers of 400:5 A make both smaller. The meter counts the energy that it sees. In one month it counts 350 kWh. How much energy did the factory really take, in MWh?","MWh",1680,0.01,"Power is voltage times current. What happens if you make both smaller?","The voltage ratio is 7,200 / 120 = 60. The current ratio is 400 / 5 = 80. Power is voltage times current, so the meter sees 1/4,800 of it. The factory took 350 × 4,800 = 1,680,000 kWh = 1,680 MWh. With the current ratio alone you would get 28 MWh. The factor of 4,800 is called the circuit multiplier. The meter can have a factor of its own on top, and the bill then uses the product of both. So check what the display shows before you multiply.","NB Power · How to understand the multiplier","https://www.nbpower.com/en/products-services/business/demand-and-energy/how-to-understand-the-multiplier"],
 "masts":["A ball on four masts","The rolling sphere model rolls an imaginary ball with a radius of 150 ft over a site. What the ball cannot touch counts as protected from lightning. Four masts, each 80 ft high, stand at the corners of a square with sides of 120 ft. The ball rests on all four tips. How high above the ground is its lowest point? Round to one decimal place.","ft",53.7,0.051,"The lowest point is above the middle of the square. How far is the middle from each mast?","Each mast is half a diagonal away from the middle: 120 × √2 / 2 = 84.9 ft. The center of the ball is √(150² − 84.9²) = 123.7 ft above the tips. The ball reaches down 150 ft from there, so it hangs 150 − 123.7 = 26.3 ft below the tips. 80 − 26.3 = 53.7 ft. With half a side, 60 ft, you would get 67.5 ft, which is too high. A roof in the middle of the square counts as protected if it stays below 53.7 ft. The 150 ft come from a weather service manual of 2017. It takes them from the 2004 edition of NFPA 780, a US standard for lightning protection. The model does not make a strike impossible. A real design belongs to a specialist and to the standard that applies at the site.","US National Weather Service · Manual 30-4106, rolling sphere model","https://www.weather.gov/media/directives/030_pdfs/pd03041006curr.pdf"],
 "reson":["Which harmonic does the capacitor bank amplify?","A factory has a transformer of 2,000 kVA with an impedance of 5%. A short circuit on its primary side would draw 120,000 kVA from the utility. A capacitor bank of 600 kvar is connected to the secondary side. Together with the transformer and the utility it forms a resonant circuit. It resonates at h times 60 Hz. Currents at whole multiples of 60 Hz are called harmonics. The formula is h = √(short-circuit kVA at the bank / kvar of the bank). What is h? Round to one decimal place.","× 60 Hz",7.1,0.051,"The transformer alone would let 2,000 / 0.05 kVA through. It is in series with the utility.","With 5% impedance, the transformer alone lets 2,000 / 0.05 = 40,000 kVA into a short circuit. In series the impedances add, and each one is proportional to 1/kVA. With the utility this gives 1 / (1/40,000 + 1/120,000) = 30,000 kVA. So h = √(30,000 / 600) = √50 = 7.1. This is close to 7, and many motor drives make harmonic currents at 5 and 7 times 60 Hz. The bank could amplify them. If you leave out the limit of the utility, you get 8.2. The formula also leaves out resistance, which makes the resonance weaker, and running motors, which move it a little higher. A harmonic study decides a real case.","Eaton · Power factor correction: a guide for the plant engineer","https://www.eaton.com/content/dam/eaton/products/low-voltage-power-distribution-controls-systems/power-factor-corrections/portfolio/eaton-pfc-guide-plant-engineer-SA02607001E.pdf"],
 "vrise":["How far does a capacitor bank raise the voltage?","A capacitor bank of 300 kvar is switched on at the secondary side of a transformer. The transformer has 1,500 kVA and a reactance of 5.75%. By about how many percent does the voltage rise there? Use rise = kvar of the bank × percent reactance / kVA of the transformer.","%",1.15,0.006,"Put the three numbers into the formula. Leave the reactance in percent.","300 × 5.75 / 1,500 = 1.15%. The bank draws a current that is ahead of the voltage. This current flows through the reactance of the transformer and lifts the voltage behind it. In the daytime this makes up for a part of the voltage drop of the loads. At night the loads are small, but the rise stays. Then the voltage can get too high. That is one reason to split a bank into parts that are switched one by one. The formula counts the transformer only. A weak line in front of it adds more rise.","Eaton · Power factor correction: a guide for the plant engineer","https://www.eaton.com/content/dam/eaton/products/low-voltage-power-distribution-controls-systems/power-factor-corrections/portfolio/eaton-pfc-guide-plant-engineer-SA02607001E.pdf"],
 "wind":["Half the wind, how much power?","A wind turbine makes 2,400 kW at a wind speed of 12 m/s. This is still below its rated wind speed, where it reaches full power. Then the wind drops to 6 m/s, and the turbine keeps running. It takes the same share of the power in the wind as before. How much power does it make now?","kW",300,0.01,"The power in the wind grows with the cube of the wind speed.","Half the speed gives (1/2)³ = 1/8 of the power. 2,400 / 8 = 300 kW. In proportion to the speed you would expect 1,200 kW. The cube has two reasons. Slower air carries less energy per kilogram, and fewer kilograms pass each second. The rule works only below the rated wind speed. Above it the turbine holds its rated power, and in a storm it stops. The share that a real turbine takes also changes with the speed. The maker shows the real values in a power curve.","US Department of Energy · Small wind guidebook","https://www.energy.gov/eere/wind/windexchange/small-wind-handbook"],
 "invq":["What is left for reactive power?","An inverter turns the DC of a solar plant into AC. It is rated for 100 kVA. The largest current that it can carry sets this rating. At noon it delivers 80 kW at its rated voltage. How much reactive power can it deliver at the same time?","kvar",60,0.01,"Real and reactive power are the two short sides of a right triangle. Which side is the rating?","√(100² − 80²) = √3,600 = 60 kvar. If you subtract the numbers directly, you get 20 kvar, which is too little. At 100 kW nothing is left. So a plant that must also deliver reactive power at full sun needs a larger inverter. This counts the limit of the current only. A real inverter also has a limit of its voltage, and the operator of the grid can ask for a certain range of reactive power.","Sandia National Laboratories · Reactive power requirements for PV and wind plants","https://www.osti.gov/servlets/purl/1039006"],
 "ttr":["Does the turns ratio still fit?","The nameplate of a transformer says 7,200 V and 240 V. A test applies a low voltage to the 7,200 V winding and measures the other one, which then has even less. It finds a voltage ratio of 30.24. By how many percent is this away from the ratio on the nameplate?","%",0.8,0.01,"Find the ratio on the nameplate first. Then compare the difference with it.","The nameplate ratio is 7,200 / 240 = 30. The difference is 0.24, and 0.24 / 30 = 0.8%. The US Bureau of Reclamation expects a field test to agree with the factory within 0.5%. This result is outside. The guide says that such a difference can mean a serious problem, and that it must be solved before the transformer is energized again. Shorted turns change the ratio. A tap changer selects how many turns are in use, so its position changes the ratio too and belongs in the test report. The guide is from 2003. The standard for the real transformer decides. Such tests belong to trained people.","US Bureau of Reclamation · Transformer diagnostics, FIST 3-31, section 14","https://www.usbr.gov/power/data/fist/fist3_31/fist3-31.pdf"],
 "windres":["Compare two winding resistances at one temperature","A copper winding of a transformer measures 412 mΩ at 20 °C. The factory report gives 500 mΩ at 75 °C. Convert the measured value to 75 °C. For copper, the resistance is proportional to the temperature in °C plus 234.5. Round to one decimal place.","mΩ",501,0.051,"Multiply by the ratio of the two temperatures, with 234.5 added to each.","412 × (75 + 234.5) / (20 + 234.5) = 412 × 309.5 / 254.5 = 501.0 mΩ. This is 0.2% above the factory value. The US Bureau of Reclamation calls agreement within 5% satisfactory, so this value is as expected. The test looks for loose connections and broken strands, which make the value higher than expected. It says nothing about the insulation. If you compare 412 with 500 directly, the winding looks 18% too low. For aluminum the number is 225 instead of 234.5. The winding must really have the temperature that you use.","US Bureau of Reclamation · Transformer maintenance, FIST 3-30, section 4.7.1","https://www.usbr.gov/power/data/fist/fist3_30/fist3_30.pdf"],
 "mixdrop":["Voltage drop with two loads on one feeder","A three-phase feeder starts at 277 V from line to neutral. Each wire of its first section has 0.020 Ω of resistance and 0.015 Ω of reactance. At the end of this section, load A takes 100 A at a power factor of 1. Each wire of the second section has 0.030 Ω and 0.020 Ω. At its end, load B takes 60 A at a power factor of 0.8 lagging. By how much is the voltage from line to neutral at load B lower than at the start of the feeder? For each section, use drop = R × (current in phase) + X × (lagging current), with the current of every load that it feeds. Round to one decimal place.","V",5.7,0.051,"Split load B into 60 × 0.8 A in phase and 60 × 0.6 A lagging. Which section carries both loads?","Load B has 48 A in phase and 36 A lagging. The second section carries load B only: 0.030 × 48 + 0.020 × 36 = 2.16 V. The first section carries both loads: 0.020 × (100 + 48) + 0.015 × 36 = 3.50 V. Together 5.66 V, or 5.7 V. This is 2% of 277 V. If you add the currents to 160 A at a power factor of 0.8, you get 6.2 V. Currents with different power factors do not simply add. The formula leaves out the small part of the drop that is at a right angle to the voltage. The full calculation with phasors gives 5.66 V here too.","Purdue University · Approximate feeder analysis","https://engineering.purdue.edu/~kekatos/pdsa/Lecture3.pdf"],
 "flow":["The first step of a power flow","A load is connected through a line to a strong bus, a point of the grid that always stays at 1 pu. Per unit (pu) means a share of a fixed base value. The line has a reactance X of 0.25 pu and no resistance. The load takes the real power P = 0.48 pu and the reactive power Q = 0.20 pu. A computer program finds the voltage at the load in steps. It starts with a guess of 1 pu and 0°. In this case the first step lowers the voltage by Q × X and the angle by P × X, in radians. What is the voltage at the load after the first step, in percent of 1 pu?","%",95,0.01,"Which of the two powers changes the voltage?","The voltage falls by 0.20 × 0.25 = 0.05 pu, to 0.95 pu or 95%. The angle becomes −0.48 × 0.25 = −0.12 rad, about −6.9°. If you use P for the voltage, you get 88%. Now the program puts these values into the exact equations and sees how much power is still missing. The second step gives 93.87% and the third 93.85%. Then almost nothing is missing and it stops. This way of closing in is called the Newton-Raphson method. The two short formulas hold only for the first step from this guess, and only for a line without resistance.","Texas A&M University · ECEN 615, lecture 4","https://overbye.engr.tamu.edu/wp-content/uploads/sites/146/2019/09/ECEN615_Fall2019_Lect4.pdf"],
 "qlim":["When a generator runs out of reactive power","A load is connected through a line to a strong bus, a point of the grid that always stays at 1 pu. Per unit (pu) means a share of a base value, here 100 MVA for all powers. The line has a reactance X of 0.25 pu and no resistance. The load takes the real power P = 0.48 pu and the reactive power Q = 0.20 pu. A small generator at the load makes no real power. It only keeps the voltage there at 1 pu too. The angle δ between the voltages at the two ends of the line follows from sin δ = P × X. The line itself takes the reactive power (1 − cos δ) / X from each end. How much reactive power must the generator make? Round to one decimal place.","Mvar",22.9,0.051,"The generator feeds the load and its own end of the line.","sin δ = 0.48 × 0.25 = 0.12, so cos δ = 0.99277. Each end of the line takes (1 − 0.99277) / 0.25 = 0.0289 pu. The generator makes 0.20 + 0.0289 = 0.2289 pu. Times 100 MVA this is 22.9 Mvar. Without the line you would get 20.0 Mvar. Now suppose that the generator can make only 15 Mvar. Then it cannot hold 1 pu. A power flow program, which calculates the voltages of a grid, keeps the generator at 15 Mvar and lets the voltage fall, here to about 98%.","Texas A&M University · ECEN 615, lecture 4","https://overbye.engr.tamu.edu/wp-content/uploads/sites/146/2019/09/ECEN615_Fall2019_Lect4.pdf"],
 "fuse":["Which fuse fits?","A circuit has 480 V and carries 42 A. A short circuit right behind the fuse can draw 31,400 A. The designer allows a fuse of at most 60 A for the wire. Five fuses are on the shelf. For each one you see the voltage, the rated current and the largest current that it can safely interrupt. (1) 250 V, 60 A, 200 kA. (2) 600 V, 60 A, 10 kA. (3) 600 V, 30 A, 200 kA. (4) 600 V, 60 A, 200 kA. (5) 600 V, 100 A, 200 kA. How many of them fit?","fuses",1,0,"Check three things for each fuse: the voltage, the normal current and the fault current.","Only fuse 4 fits. Fuse 1 is made for 250 V, which is less than 480 V. Fuse 2 can interrupt 10 kA, but the fault can draw 31.4 kA. It might burst. Fuse 3 would open at the normal current of 42 A. Fuse 5 is larger than the 60 A that the wire allows. If you forget the fault current, you also accept fuse 2. The limit of 60 A belongs to this problem only. In a real design it comes from the electrical code. The fuse must also work together with the devices before and after it.","IAEI Magazine · Fuseology fundamentals","https://iaeimagazine.org/issue/2021-november-december/fuseology-fundamentals/"],
 "grade":["How long must the backup relay wait?","Two protection relays see the same fault. The one near the fault is set to 0.40 s. After this time it trips its breaker, which needs 5 cycles of 60 Hz to open. The backup relay should trip only if this fails. The engineer wants a reserve of 0.10 s. Each relay can be up to 7% faster or slower than its setting. What is the smallest setting of the backup relay that keeps this reserve in the worst case? Round up to two decimal places.","s",0.66,0.006,"In the worst case the near relay is slow and the backup relay is fast.","The near relay takes at most 0.40 × 1.07 = 0.428 s. The breaker takes 5 / 60 = 0.083 s. With the reserve this is 0.611 s. The backup relay may trip at 93% of its setting, so the setting must be at least 0.611 / 0.93 = 0.657 s. Rounded up this is 0.66 s. Without the 7% you would get 0.59 s. This is the check for one fault current. The two relays must keep this gap in time at every fault current that is possible. The reserve and the 7% are numbers of this problem and not from a standard.","GE Vernova · Coordination time in feeder relays","https://www.gevernova.com/electrification/sites/default/files/resources/products/support/f60/get8398.pdf"],
 "acnode":["Two nodes in an AC network","A source of 10 V at 0° feeds node A through 2 Ω. A capacitor of −j2 Ω connects node A to ground. A resistor of 2 Ω connects node A to node B. An inductor of j2 Ω connects node B to ground. What is the magnitude of the voltage at node B? Round to two decimal places.","V",4.47,0.006,"Start at the end far from the source. Combine the resistor and the inductor at node B, and put the capacitor in parallel.","The path through node B has 2 + j2 Ω. In parallel with −j2 Ω this is (−j2)(2 + j2) / 2 = 2 − j2 Ω. So node A has 10 × (2 − j2) / (4 − j2) = 6 − j2 V. At node B the inductor takes its share: (6 − j2) × j2 / (2 + j2) = 4 + j2 V. Its size is √(4² + 2²) = 4.47 V, and its angle is 26.6°. As a check, the current from A to B is (2 − j4) / 2 = 1 − j2 A. The inductor carries (4 + j2) / j2 = 1 − j2 A, which is the same. If you take the capacitor as +j2 Ω, you get 3.33 V.","Fiore · AC electrical circuit analysis, section 6.2","https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/AC_Electrical_Circuit_Analysis%3A_A_Practical_Approach_(Fiore)/06%3A_Nodal_and_Mesh_Analysis/6.2%3A_Nodal_Analysis"],
 "repair":["How long is a machine out of order?","A machine should run all year, 8,760 hours. On average it runs for 1,500 hours until it fails. A repair then takes 6 hours on average. How many hours per year is it out of order? Round to one decimal place.","h",34.9,0.051,"One round is 1,500 hours of work and 6 hours of repair. Which share of a round is repair?","The share is 6 / (1,500 + 6) = 0.398%. Over a year this is 8,760 × 0.00398 = 34.9 hours. If you divide by 1,500 alone, you get 35.0 hours. The difference is small here, but it grows with long repairs. The two averages are called mean time between failures (MTBF) and mean time to repair (MTTR). The machine works for 99.6% of the year, and this share is its availability. With a repair time of 2 hours, only 11.7 hours are lost. These are averages over many years. One single year can be much better or worse.","AWS · Understanding availability","https://docs.aws.amazon.com/whitepapers/latest/availability-and-beyond-improving-resilience/understanding-availability.html"],
 "decim":["Drop samples without an error","An analog-to-digital converter measures a signal 96,000 times per second. A program then keeps only every twelfth sample. Before it drops the others, a digital filter must remove all high frequencies. Otherwise they look like low ones afterwards. Above which frequency must the filter remove everything?","kHz",4,0.01,"How many samples per second are left? How high can a frequency be at this rate?","96 / 12 = 8 kHz is the new sampling rate. A signal may contain frequencies up to half its sampling rate, so everything above 4 kHz must go. If you forget the half, you get 8 kHz. Why not sample at 8 kHz from the start? Then an analog filter in front of the converter would have to cut off very steeply. At 96 kHz only frequencies above 92 kHz can look like ones below 4 kHz, so a simple analog filter is often enough. The digital filter does the steep part. A real filter needs some room, so the useful range ends a little below 4 kHz.","Smith · The scientist and engineer’s guide to DSP, chapter 3","https://www.dspguide.com/ch3/6.htm"],
 "polar":["What does a tilted antenna lose?","The electric field of a radio wave swings up and down. This is called vertical polarization. A straight antenna receives it best if it is vertical too. Seen along the path of the wave, this one is tilted by 30° to the side. It receives the share cos² 30° of the power. How many decibels are lost? Round to two decimal places.","dB",1.25,0.006,"Loss in dB = −10 × log₁₀ of the share.","cos 30° = 0.866, and its square is 0.75. So the antenna receives 75% of the power. −10 × log₁₀(0.75) = 1.25 dB. The field falls with the cosine and the power with its square. Without the square you would get 0.62 dB. At 45° the loss is 3 dB. At 90° the antenna would receive nothing in theory. In practice it still receives a little, because walls and the ground turn the polarization, and no antenna is perfect.","McMaster University · Polarization, lecture 5","https://www.ece.mcmaster.ca/faculty/nikolova/antenna_dload/current_lectures/L05_Polar.pdf"],
 "guide":["From which frequency does a metal pipe carry a wave?","A waveguide is a metal pipe that carries radio waves. This one is filled with air and has a rectangular opening, 40 mm wide and 20 mm high. A wave can pass only if half its wavelength fits into the width. From which frequency on is that so? Light and radio waves travel at 3 × 10⁸ m/s. Round to two decimal places.","GHz",3.75,0.006,"Which wavelength is twice the width? Divide the speed by it, in meters.","The longest wavelength is 2 × 40 = 80 mm. The frequency is 3 × 10⁸ / 0.080 = 3.75 GHz. It is called the cutoff frequency. If you forget the half, you get 7.5 GHz. From 7.5 GHz on, other wave patterns also fit into the pipe, and they travel at different speeds. So a waveguide is used between these two frequencies, and not too close to either one. The formula holds for a pipe filled with air and with walls that conduct well.","Ellingson · Electromagnetics II, section 6.10","https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electro-Optics/Book%3A_Electromagnetics_II_(Ellingson)/06%3A_Waveguides/6.10%3A_Rectangular_Waveguide-_Propagation_Characteristics"],
 "routh":["How much gain before the loop swings?","A control loop has the characteristic equation s³ + 6s² + 8s + K = 0. Its roots tell whether a disturbance dies out. For a cubic equation s³ + as² + bs + c = 0 with positive a, b and c, the Routh test says that the loop is stable if a × b is larger than c. Below which gain K is this loop stable?","gain",48,0.01,"Which numbers are a, b and c here?","6 × 8 = 48, so the loop is stable for K between 0 and 48. At K = 48 the loop swings without end, at √8 = 2.83 rad/s. You can check this. Put s = j2.83 into the equation, and both the real and the imaginary part are zero. Above 48 the swing grows. The test only says whether the loop is stable. It does not say how well. A loop with K = 47 is stable, but every disturbance makes it swing for a long time. A pure time delay does not fit into such an equation. Another test, the phase margin, covers it.","University of Washington · Routh-Hurwitz stability","https://faculty.washington.edu/chx/teaching/fbintro/lec10-routh-hurwitz-stability/"],
 "psk":["How far may a symbol turn?","A transmitter sends 3 bits with each symbol. Each symbol is one of 8 angles of a carrier wave, evenly spread over the full circle. This method is called 8-PSK (phase-shift keying). The receiver picks the angle that is closest to what it measures. It compares each symbol with a wave that it makes itself. This wave is a little off, so every symbol seems to be turned by 9°. How many more degrees may noise turn a symbol in the same direction before the receiver picks the wrong angle?","°",13.5,0.01,"How far apart are two neighbors? Where is the border between them?","Two neighbors are 360 / 8 = 45° apart. The border is halfway, at 22.5°. The error of 9° already uses a part of this, so 22.5 − 9 = 13.5° are left. If you use the whole 45° instead of half, you get 36°. With 16 angles the border would be at 11.25°, and only 2.25° would be left. So links that send more bits with each symbol usually change the amplitude of the wave as well as its angle.","MIT OpenCourseWare 6.450 · Lecture notes, chapter 6","https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/1e8d60eb6c0a68cc48e81af039fd4af6_book_6.pdf"],
 "fade":["How often does a mobile signal drop out?","A phone receives the same signal over many paths, from walls, cars and hills. The parts add up differently at every place, so the received power goes up and down. This is called fading. If no path is much stronger than the others, the power is below a limit during a part of the time. This part is 1 − e^(−limit/average). A designer plans an average power that is 10 dB above the limit of the receiver. For which percentage of the time is the signal too weak? Round to one decimal place.","%",9.5,0.051,"Which factor in power is 10 dB? Then limit/average is one divided by it.","10 dB is a factor of 10, so the limit is 0.1 of the average. 1 − e^(−0.1) = 1 − 0.905 = 9.5%. With 20 dB it is 1.0%, and with 30 dB it is 0.1%. So each further 10 dB makes the dropouts about ten times rarer. More transmit power is an expensive way to do this. Two antennas some distance apart help more, because they rarely both get a weak signal at the same time. The model behind the formula is called Rayleigh fading. With a direct view of the transmitter the signal drops out less often.","University of Ottawa · ELG4179, lecture 4","https://www.site.uottawa.ca/~sloyka/elg4179/Lec_4_ELG4179.pdf"],
 "aloha":["How much of a shared channel gets through?","Many stations share one radio channel. Time is divided into slots, and one packet of data fills one slot. A station may start only at the beginning of a slot. If two stations send in the same slot, both packets are lost. All stations together send G packets per slot on average, at random. The share of slots with exactly one packet is then G × e^(−G). Here G = 0.5. In which percentage of the slots does a packet get through? Round to one decimal place.","%",30.3,0.051,"Put G = 0.5 into the formula. e^(−0.5) = 0.6065.","0.5 × 0.6065 = 30.3%. In 60.7% of the slots nobody sends, and in the other 9.0% packets collide. The best value is 36.8%, at G = 1. If the stations send even more, collisions take away more than the new packets bring. This method is called slotted ALOHA. Without slots the best value is only 18.4%. The formula assumes a large number of stations that do not know of each other.","MIT OpenCourseWare 6.263 · Lectures 13 and 14","https://ocw.mit.edu/courses/6-263j-data-communication-networks-fall-2002/resources/lectures13_14/"],
 "waves":["Many colors in one fiber","One glass fiber can carry many beams of light at the same time, each with its own wavelength, or color. At the far end a filter separates them. In one system each beam gets a frequency range of 100 GHz, and all beams together may use 4,000 GHz. Each beam carries 10 Gbit/s. How much data does the fiber carry per second?","Gbit/s",400,0.01,"How many beams fit next to each other?","4,000 / 100 = 40 beams. 40 × 10 = 400 Gbit/s in one direction. This is called wavelength-division multiplexing (WDM). The beams do not take turns. Each has its own color all the time, just like radio stations with their own frequencies. An information sheet of the International Telecommunication Union (ITU) from 2008 names systems of this size, with up to forty channels of 10 Gbit/s. With 50 GHz for each beam, 80 beams would fit. Newer systems also send more data on each beam.","ITU · Recommendations for optical systems with many channels","https://www.itu.int/dms_pub/itu-t/oth/0B/04/T0B040000292C01PDFE.pdf"],
 "queue":["How long does a packet stay in a router?","Packets arrive at a router at random, 880 per second on average. Its link can send 1,000 packets per second on average. A packet waits in a queue until the link is free. In a simple model, the average time in the router is 1 / (sending rate − arrival rate). It includes the waiting and the sending. How long is it, in milliseconds? Round to two decimal places.","ms",8.33,0.006,"The formula gives seconds.","1 / (1,000 − 880) = 1/120 s = 8.33 ms. The sending alone takes 1 ms, so a packet waits for 7.33 ms on average. At 990 packets per second the time is already 100 ms. A link that is almost full has a long queue, although it is not overloaded. The model is called M/M/1. It assumes random arrivals, random packet lengths and room for any number of waiting packets. Real traffic often comes in bursts, and then packets wait longer.","MIT OpenCourseWare 6.263 · Lectures 5 and 6","https://ocw.mit.edu/courses/6-263j-data-communication-networks-fall-2002/resources/lectures5_6/"],
 "bcd":["Read the minutes of a clock chip","A clock chip stores each decimal digit in its own four bits. This is called binary-coded decimal (BCD). In the byte for the minutes, the upper half holds the tens and the lower half holds the ones. A program reads 0100 0111. How many minutes is that?","min",47,0,"Read each group of four bits as one digit.","0100 is 4 and 0111 is 7, so it is 47 minutes. If you read the whole byte as one binary number, you get 71. In hexadecimal the byte is 0x47, so BCD looks like the decimal number there. A program that wants to calculate with it takes 10 × the upper digit plus the lower digit. BCD wastes some room, because a byte can hold only 00 to 99. In the PCF8563, the chip of the data sheet below, the highest bit of the minutes byte is unused. So a program sets it to 0 before it calculates.","NXP · PCF8563 data sheet, minutes register","https://www.nxp.com/docs/en/data-sheet/PCF8563.pdf"],
 "quorum":["How many servers may fail?","A cloud service keeps the same data on 7 servers. A change counts only when more than half of the 7 have stored it. What is the largest number of servers that may fail while the service still accepts changes?","servers",3,0,"What is the smallest number that is more than half of 7?","More than half of 7 is 4. So 4 servers must work, and 3 may fail. Why more than half? Any two groups of 4 share at least one server. Suppose that the network breaks into two parts. Then only one part can have 4 servers, and only this part can accept changes. So the two parts can never accept different changes. An eighth server would not help. More than half of 8 is 5, and again only 3 may fail. This counts servers that stop. If a server can send wrong answers, more servers are needed.","Ongaro and Ousterhout · The Raft consensus algorithm","https://raft.github.io/raft.pdf"],
 "tagbits":["Split an address for a cache","A cache is a small, fast memory that keeps copies of recent data. This one holds 64 KiB in lines of 64 bytes (1 KiB is 1,024 bytes). An address has 32 bits. The lowest bits pick the byte within a line. The next bits pick the line. The rest is called the tag. The cache stores it to know where in memory the line came from. How many bits does the tag have?","bits",16,0,"How many lines does the cache have? Both 64 and the number of lines are powers of two.","64 = 2⁶, so 6 bits pick the byte. The cache has 65,536 / 64 = 1,024 = 2¹⁰ lines, so 10 bits pick the line. 32 − 6 − 10 = 16 bits are left for the tag. If you forget the bits for the byte, you get 22. Here each address has only one possible line. This is called a direct-mapped cache. Two addresses with the same 10 line bits but different tags push each other out, even if the rest of the cache is empty. Many caches offer several places for each address. Then fewer bits pick the place, and the tag gets longer.","Computation Structures · Caches","https://computationstructures.org/lectures/caches/caches.html"],
 "block":["How long can a low task hold up a high one?","Three tasks share one processor. H has the highest priority, then M, then L. H and L also share a bus. The bus has a lock. Only one task can hold the lock at a time, and only this task may use the bus. L needs at most 3 ms of the processor until it gives the lock back. H needs 2 ms of the processor. M needs 5 ms and does not use the bus. While H waits for the lock, L runs with the priority of H. H asks for the lock just after L took it. How many milliseconds after that is H finished at the latest?","ms",5,0.01,"Can M interrupt L while H is waiting?","H waits until L gives the lock back, at most 3 ms. In this time L has the priority of H, so M cannot interrupt it. Then H runs for 2 ms. 3 + 2 = 5 ms. Without the raised priority, M could interrupt L for 5 ms while L still holds the lock. H could then need 10 ms, held up by a task that it has nothing to do with. This problem is called priority inversion, and the cure is called priority inheritance. It makes the wait shorter, but it does not remove it. So a task should hold a lock only for a short time.","FreeRTOS · Kernel book, chapter 8","https://github.com/FreeRTOS/FreeRTOS-Kernel-Book/blob/main/ch08.md"],
 "mask":["An interrupt that has to wait","An interrupt is a signal that makes the processor stop and run a short function, the handler. A handler of low priority runs for 400 clock cycles. For the first 150 cycles it turns all interrupts off, because it changes data that other handlers use too. An interrupt of high priority arrives 40 cycles after this handler started. The processor needs 12 cycles to enter a handler. How many cycles after this arrival does the high-priority handler start?","cycles",122,0,"When are the interrupts on again, counted from the arrival?","The interrupts are on again after 150 − 40 = 110 cycles. Then the processor needs 12 cycles to enter the handler. 110 + 12 = 122 cycles. If the interrupts had been on, the high-priority handler would have interrupted the low one and started after 12 cycles. This is called nesting. So the longest time with interrupts turned off adds to the worst delay of every interrupt. Keep it short. Some events still get through. On an Arm Cortex-M processor these are the reset, the hard fault (a serious error) and the non-maskable interrupt (NMI), which cannot be turned off.","Interrupt blog · Exceptions on Cortex-M","https://interrupt.nordicsemi.com/blog/arm-cortex-m-exceptions-and-nvic"],
 "mbr":["Why old partition tables stop at 2 TB","A disk can be split into parts, called partitions. For decades a PC kept the list of them in the master boot record (MBR). It uses 4 bytes to store the size of each partition, counted in sectors of 512 bytes. How large can a partition be at most? Give the answer in terabytes (1 TB = 10¹² bytes), rounded to one decimal place.","TB",2.2,0.051,"How many different values fit into 32 bits?","4 bytes are 32 bits, and 2³² = 4.29 billion. Times 512 bytes this is 2.2 × 10¹² bytes, or 2.2 TB. In binary units it is 2 TiB (1 TiB is 2⁴⁰ bytes), and so people speak of the 2 TB limit. UEFI, the firmware of newer PCs, uses a newer table called GPT. It stores sector numbers in 64 bits, so this limit is gone. With sectors of 4,096 bytes the old table would reach 17.6 TB.","UEFI Forum · Specification 2.10, section 5.2","https://uefi.org/specs/UEFI/2.10/05_GUID_Partition_Table_Format.html"],
 "modules":["What do layers save?","A program has 12 parts in three layers of 4. The screens are on top, the calculations are in the middle and the storage is at the bottom. A part may call only the parts in the layer directly below its own. How many different connections from a caller to a called part are possible?","connections",32,0,"Count from the top layer to the middle first.","Each of the 4 parts on top may call each of the 4 in the middle. That is 4 × 4 = 16. The same holds from the middle to the bottom, so 32 in total. Without the rule each of the 12 parts could call the 11 others, which is 132. Fewer connections mean that a change spreads less far. If the storage changes, you check the calculations. The screens never call the storage directly. The rule has a price too. Each call has to go through every layer, even if a layer only passes it on.","Microsoft · Common web application architectures","https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures"],
 "inspect":["Plan a code inspection","In an inspection, a small group reads a program together and looks for defects. A team has 90 pages of new source code. An older NASA standard suggests at most 10 pages of source code per hour and meetings of about 2 hours. How many meetings does the team need?","meetings",5,0,"How many pages fit into one meeting?","One meeting covers 10 × 2 = 20 pages. 90 / 20 = 4.5, so the team needs 5 meetings. The limit of 2 hours has a reason. After that, people find fewer defects. The standard asks for at least three people. One leads the meeting, one presents the code and one writes the defects down. The author takes part but must not lead or present. An author who leads is not neutral. An author who presents tends to read what was meant and not what is written. The standard calls the 10 pages a starting value. A team should replace it with a value from its own experience. NASA lists the standard as inactive today.","NASA · Software formal inspections standard, NASA-STD-8739.9","https://ntrs.nasa.gov/citations/20180004877"],
 "access":["When is the data of a memory chip valid?","The data sheet of a memory chip gives three delays, each with its longest value. The data is valid 55 ns after the address, 55 ns after the signal “chip enable” and 30 ns after the signal “output enable”. All three must have passed. A processor sends the address at 0 ns, chip enable at 15 ns and output enable at 45 ns. From what time on is the data valid for sure?","ns",75,0,"Add each delay to its own start. Which of the three ends last?","Address: 0 + 55 = 55 ns. Chip enable: 15 + 55 = 70 ns. Output enable: 45 + 30 = 75 ns. The last one decides, so the data is valid from 75 ns on. If you look at the address alone, you get 55 ns and read too early. A chip with a faster address time would not help here. An earlier output enable would. The numbers are those of a real chip, a 32 KB static RAM. The delays of the wires and the time that the processor needs to read the data come on top.","Alliance Memory · AS6C62256 data sheet, read cycle","https://www.alliancememory.com/wp-content/uploads/AS6C62256-23-March-2016-rev1.2.pdf"],
 "race":["Find the race in a state code","A circuit without a clock goes through four states in a circle: A, B, C, D and back to A. Two bits store the state. The codes are A = 00, B = 01, C = 10 and D = 11. If two bits have to change in one step, one of them is always a little faster, and the circuit can end up in a wrong state. This is called a race. How many of the four steps have a race?","steps",2,0,"Write the codes of each step next to each other. How many bits differ?","A to B is 00 to 01, one bit. B to C is 01 to 10, two bits. C to D is 10 to 11, one bit. D to A is 11 to 00, two bits. So two steps have a race. Now swap the codes of C and D: 00, 01, 11, 10. Each step changes only one bit, and no race is left. This order is a Gray code. Not every circuit can be fixed this way. Some need an extra state or an extra bit. A circuit with a clock avoids the problem, because it looks at the bits only after they have settled.","KTH · Asynchronous sequential circuits, part 1","https://www.kth.se/social/files/5614f276f276540f414f32ae/F12en.pdf"],
 "assert":["Count the failures of an assertion","An assertion is a rule that a simulator checks by itself while a test runs. Two parts of a chip share a bus. Before a part uses the bus, it sends a request and waits for the permission, called a grant. The rule says that each request gets its grant 1 to 3 clock cycles later. A simulation of the whole chip contains six requests, one after the other. Each request lasts one cycle, and the next one comes only after the grant. The grants come after 1, 3, 2, 4, 3 and 5 cycles. How often does the assertion fail?","failures",2,0,"Does a delay of exactly 3 cycles keep the rule?","Twice. Only the delays of 4 and 5 cycles break the rule. The two delays of exactly 3 cycles are allowed. For such requests the rule is a single line in the language SystemVerilog: assert property (@(posedge clk) req |-> ##[1:3] gnt); In words: a request at a rising clock edge (posedge clk) must get its grant 1 to 3 cycles later. The line checks every request in every test and reports the exact time of a failure. But it checks only what someone wrote down. This line does not know which grant belongs to which request, so requests that overlap need a longer rule. A test without any request never breaks the rule, so also count how often the rule was used.","Doulos · SystemVerilog assertions tutorial","https://www.doulos.com/knowhow/systemverilog/systemverilog-tutorials/systemverilog-assertions-tutorial/"],
 "steer":["How far does a fast output swing?","An output of a fast chip has two pins. It sends a constant 16 mA through one of them, never through both. This is called current-mode logic (CML). Inside the chip, a resistor of 50 Ω connects each pin to the supply. A wire leads from each pin to a receiver, which has another 50 Ω from each wire to the supply. By how many millivolts does the voltage of a pin fall when the current switches to it?","mV",400,0.01,"The current of this pin comes through two resistors at the same time.","Two resistors of 50 Ω in parallel are 25 Ω. 16 mA × 25 Ω = 400 mV. Without the resistor in the receiver it would be 800 mV. The small swing makes the output fast. The two resistors also match a line of 50 Ω, so little of the signal is reflected. The price is power, because the 16 mA flow all the time, even if no data is sent. Other chips use other currents.","Texas Instruments · Comparator output types, section 2.3.4","https://www.ti.com/lit/pdf/slca006"],
 "uplink":["How many links do the switches need?","An office has 6 network switches. They are joined and work like one large switch. Each has 48 ports of 1 Gbit/s for desks. Shared links of 10 Gbit/s each connect this group to the rest of the network. The desks never all send at once. So the designer lets all ports together be up to 12 times as fast as all shared links together. How many links are needed at least?","links",3,0,"Add up the speed of all ports first. How fast must the shared links be together?","The ports add up to 6 × 48 = 288 Gbit/s. The shared links need at least 288 / 12 = 24 Gbit/s. Two links give only 20, so 3 links are needed. With 3 links, the ports are 288 / 30 = 9.6 times as fast as the links. Now test the design. If one of the 3 links fails, the ratio is 288 / 20 = 14.4, which is above the limit. If the limit must hold even then, take 4 links. If the switches were not joined, each one would need its own link, so 6. The number 12 is a choice of this problem. The right value depends on what people do at their desks, and a measurement of the traffic shows it.","Fortinet · Switching reference architecture, access layer","https://docs.fortinet.com/document/fortiswitch/7.2.3/switching-reference-architecture-guide/678852/access-layer"],
 "bench":["How long does the speed test of a switch take?","A team tests a new network switch in the lab. It sends frames, the packages of data on a network cable, in 7 different sizes. For each size it looks for the highest speed at which no frame is lost. It tries a speed, then a higher or a lower one, and so on. Here this takes 8 trials for each size, and each trial sends for 60 seconds. How many minutes does the sending take in total?","min",56,0.01,"How many trials are there in total?","7 × 8 = 56 trials of one minute each, so 56 minutes. The seven sizes and the 60 seconds come from RFC 2544, a common guide for tests of a single network device in a lab. The sizes go from 64 to 1,518 bytes. Small frames are the harder test. At the same speed more of them arrive each second, and the device must decide about each one. A real plan needs more time, for breaks between the trials and for tests of delay and loss. Never run this test on a network that people use, because it fills the links on purpose. A later note, RFC 6815, forbids it.","RFC 2544 · Benchmarking of network devices","https://www.rfc-editor.org/rfc/rfc2544"],
 "shared":["Size a shared grounding wire","Three circuits run in one metal pipe. Their breakers are rated 20 A, 60 A and 100 A. One equipment grounding conductor serves all three. This is the wire that connects the metal cases back to the source. The electrical code has a table that gives its size for each breaker rating. Which rating do you look up?","A",100,0,"Suppose that a fault happens on the circuit that needs the most current to open its breaker.","100 A, the largest of the three. A fault can happen on any of the circuits, so the shared wire must carry enough current to open the largest breaker. Do not add the ratings to 180 A. If the live wires are made thicker because of voltage drop, this wire must grow with them. The wire to the ground rods follows another rule. Its size comes from the supply conductors and not from a breaker. The handbook linked below uses the 2008 National Electrical Code. The PE Power exam supplies the 2020 edition, so take the table from there.","US Department of Energy · Electrical safety handbook, section 5.10","https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1092-2013.pdf#page=52"],
 "breaker":["Choose a breaker for a load that stays on","A cable feeds a panel with 40 A of lighting that stays on all day and 20 A of tools that run for a few minutes at a time. You can buy breakers of 50, 60, 70 and 80 A. They are ordinary breakers. None is listed to carry 100% of its rating for hours. What is the smallest breaker that fits this load?","A",70,0,"A load that runs for 3 hours or more counts with an extra 25%.","1.25 × 40 + 20 = 70 A, so the 70 A breaker just fits. The plain sum is 60 A, but a 60 A breaker is too small. An ordinary breaker may carry a load for hours only up to 80% of its rating. So each ampere of lighting takes up 1 / 0.80 = 1.25 A of the rating. The tools count as they are. Adding 25% to them as well gives 75 A and a larger breaker than you need. If the breaker and its enclosure are listed together for 100%, you may use the plain sum. The breaker must also protect the wire, which is a separate check. The paper linked below uses the 2014 National Electrical Code and prints section 240.20(A). Other papers number this rule differently, so find the section in the 2020 edition.","ABB · Breakers rated 80% and 100%","https://library.e.abb.com/public/dfd81f0d5f1f4f09b89a42b4b67d1fc4/61914333_circuit_breaker_ratings3-5.pdf"],
 "gas":["Match the gas group","A room is Class I, Division 1. This means that enough flammable gas or vapor to ignite can be there during normal operation. Here it is acetaldehyde vapor. It belongs to Group C and ignites at 175 °C. Five fixtures are in stock, all approved for Division 1. Each mark gives the class, the groups and the hottest temperature that the fixture can reach. P: Class I, Group D, 135 °C. Q: Class I, Groups C and D, 180 °C. R: Class I, Groups C and D, 165 °C. S: Class I, Groups B, C and D, 135 °C. T: Class II, Groups E, F and G, 120 °C. How many of the five may be used here?","fixtures",2,0,"Check three things for each fixture: the class, the group letter and the marked temperature.","Two, R and S. P is cool enough but not approved for Group C. Q can reach 180 °C, which is hotter than the ignition temperature. T is made for dust and not for gas. Each letter stands for materials that explode in a similar way. Typical gases are acetylene for A, hydrogen for B, ethylene for C and propane for D. For dust, E is metal, F is coal and G is grain. The marked temperature holds for a room of up to 40 °C. The temperature rule comes from OSHA 1910.307. The UL guide is from 2013 and names no edition of the code.","UL · Hazardous locations, groups and temperature codes","https://code-authorities.ul.com/wp-content/uploads/sites/2/2015/01/UL-Hazloc-binder-insert-2013-online.pdf"],
 "start":["Power back in ten seconds","In a hospital, the backup generator must be able to supply the most important circuits within 10 seconds. After the power fails, the controller waits 3.0 s, in case the power comes right back. The generator then needs 4.5 s to start and reach its voltage. The transfer switch, which moves the circuits over to it, takes another 1.8 s. How many of the 10 seconds are left?","s",0.7,0.005,"The three steps happen one after the other.","3.0 + 4.5 + 1.8 = 9.3 s, and 10 − 9.3 = 0.7 s is left. That is not much. A cold engine or a weak starter battery can use it up. So the generator is tested under load about once a month. If you leave out the wait of the controller, you get 3.7 s, which is wrong. The most important circuits are the life safety branch, such as exit signs and alarms, and the critical branch, such as light and outlets for patient care. The 10 seconds come from a 2012 standard for health care buildings, as a US government inspection form quotes it. The PE Power exam does not supply that standard. It supplies the 2020 National Electrical Code, so look there for hospitals.","CMS · Fire safety survey form, item K918","https://www.cms.gov/Medicare/CMS-Forms/CMS-Forms/downloads/cms2786R.pdf#page=42"],
 "cord":["Measure the way to the pool","A US workplace rule sets the smallest distance between an outlet and a swimming pool. An outlet is 15 ft from a pool in a straight line, but a solid wall stands between them. The cord of a lamp would have to run 12 ft to the end of the wall and then 9 ft to the pool. Which distance do you compare with the rule?","ft",21,0.05,"Think of the way that a cord could really take.","21 ft. The rule counts the shortest path of a cord that does not go through a wall, a floor or a ceiling: 12 + 9 = 21 ft. The straight 15 ft does not count, because no lamp can reach the water that way. Under this rule, an ordinary outlet must be at least 10 ft from the pool. Outlets near the pool also need a GFCI, a device that switches off when a small current leaks away. The PE Power exam supplies the 2020 National Electrical Code and not this rule. A 2019 checklist for pool inspections already gives a shorter distance for some outlets. So look the distance up in the code, and do not learn the 10 ft for the exam.","OSHA 1910.306 · Swimming pools, paragraph (j)","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.306"],
 "line":["How far from the overhead line?","An overhead line has 138 kV between any two of its three wires. A painter without electrical training works nearby on a ladder. The US workplace rule asks for 10 ft at up to 50 kV to ground. It adds 4 inches for every 10 kV above that. The distance counts from the painter and from the longest thing that the painter can touch, such as a pole or the ladder. What is the smallest distance that the rule allows? Round to one decimal place.","ft",11,0.051,"The rule uses the voltage to ground. For three phases, divide the voltage between two wires by √3.","138 / √3 = 79.7 kV to ground. That is 29.7 kV above 50, so the rule adds 2.97 × 4 = 11.9 in. The distance is 10 ft 11.9 in, or 11.0 ft. With 138 kV instead of 79.7 kV you would get 12.9 ft. This is arithmetic practice and not permission to work near a line. The same rule first asks for the line to be switched off and grounded, or for other protection, before any work starts. A pole without an insulating rating counts as part of the painter, even if it is made of wood. The rule for cranes asks for more distance. The PE Power exam supplies NFPA 70E, edition 2021, and not this rule. That standard has its own tables.","OSHA 1910.333 · Overhead lines, paragraph (c)(3)","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.333"],
 "count":["Pairwise validation","A test rack has eight distinct boards. A test compares two different boards at a time. How many runs cover every unordered pair once?","runs",28,0,"Count the ordered pairs, then ask how many times you counted the same comparison.","There are 8 choices for the first board and 7 for the second. Swapping the boards gives the same comparison, so 8 × 7 / 2 = 28 runs. If each board could play a different role, such as sender and receiver, there would be 56 ordered tests.","MIT · Counting","https://ocw.mit.edu/courses/res-6-012-introduction-to-probability-spring-2018/d9b5409a84567a002ebecf3b188dd2c7_MITRES_6_012S18_L04.pdf#page=5"],
 "retry":["Retest a failing device","Each measurement has a 5% chance of a false failure. A good unit is rejected only if two independent measurements both fail. What percentage of good units are rejected?","%",0.25,0.0001,"Convert percentages to fractions before multiplying. Check that the second error is independent.","The probability is 0.05 × 0.05 = 0.0025. Multiplying by 100 gives 0.25%. A persistent fixture offset can affect both readings, so independence needs evidence before applying this model to test data.","MIT · Independence","https://ocw.mit.edu/courses/res-6-012-introduction-to-probability-spring-2018/b252f66a64dfdfeba5387696f78c1039_MITRES_6_012S18_L03AS.pdf#page=7"],
 "nodes":["Solve two coupled nodes","A 14 V source feeds A through 1 kΩ. A also connects to ground through 1 kΩ and to B through 1 kΩ. B connects to ground through 2 kΩ. All voltages use that same ground. What is the voltage at B?","V",4,0.001,"Sum currents leaving each node. In volts and kilohms the equations give milliamps.","At A, (A − 14) + A + (A − B) = 0. At B, (B − A) + B/2 = 0. The second equation gives A = 1.5B. Substituting into 3A − B = 14 gives B = 4 V and A = 6 V. The source supplies 8 mA, split into 6 mA and 2 mA.","MIT · Node and mesh methods","https://ocw.mit.edu/courses/6-071j-introduction-to-electronics-signals-and-measurement-spring-2006/9d19116cbabeada1c98004a4367a0ee0_nodal_mesh_methd.pdf#page=1"],
 "source":["Change the source model","An ideal 12 V supply drives a 3 kΩ resistor into a port. A 6 kΩ resistor joins that port to ground. What current would the Norton equivalent deliver into an ideal short across the port? Work on paper.","mA",4,0.001,"Find the unloaded divider voltage and the resistance seen at the port with the ideal source set to zero.","The Thévenin voltage is 12 × 6 / (3 + 6) = 8 V. Setting the ideal voltage source to zero puts 3 kΩ and 6 kΩ in parallel, giving 2 kΩ. The equivalent current is 8 V / 2 kΩ = 4 mA. The short bypasses the 6 kΩ resistor, which gives the same result directly.","Michigan State · Circuit analysis","https://www.maec.msu.edu/application/files/8017/1923/9648/Tech_Note_230_Advanced_Circuit_Analysis.pdf#page=11"],
 "filter":["Trace a digital filter","A filter uses y[n] = 0.25x[n] + 0.75y[n−1]. The previous output y[−1] is zero. A unit step starts at n = 0. What is y[2]?","unitless",0.578125,0.0005,"The first update is at zero. Include three updates to reach sample two.","The sequence starts at 0.25, then 0.4375, then 0.578125. As a cross-check, the distance to the final value of 1 shrinks by a factor of 0.75 each time. After three updates the output is 1 − 0.75³.","DSP Guide · Single-pole filters","https://www.dspguide.com/ch19/2.htm"],
 "slip":["Compare rotor and field speed","A four-pole induction motor on a 60 Hz source turns at 1,746 rpm. What is its slip as a percentage of synchronous speed?","%",3,0.001,"Synchronous speed in rpm is 120 times electrical frequency divided by the number of poles.","The field turns at 120 × 60 / 4 = 1,800 rpm. The rotor falls behind by 54 rpm. Divide by the field speed, 54 / 1,800 = 0.03, or 3%. Dividing by rotor speed changes the definition.","University of Utah · Induction motors","https://my.ece.utah.edu/~ece3600/Notes_Induction_Motors_S23.pdf#page=1"],
 "qam":["From symbols to payload","A 16-QAM link sends 2 million symbols per second with a 3/4 code rate. Quadrature amplitude modulation (QAM) uses one of 16 signal points per symbol. Ignore pilots, framing and retransmissions. What information rate remains?","Mbit/s",6,0.001,"How many bits distinguish 16 points? The code rate gives the information fraction.","Four bits select one of 16 points because 2⁴ = 16. At 2 million symbols per second that is 8 Mbit/s of coded bits. The information share is 8 × 3/4 = 6 Mbit/s. Pilots and headers would reduce payload further.","WPI · Wireless transmission","https://web.cs.wpi.edu/~emmanuel/courses/cs525m/S06/slides/wireless_transmission.pdf#page=29"],
 "layers":["Which layer makes the decision?","A conventional Ethernet bridge forwards a frame using its destination MAC address. Which numbered layer of the seven-layer OSI model makes that forwarding decision?","layer",2,0,"The physical layer carries signals. The next layer interprets frames.","The data link layer is layer 2. An Ethernet frame carries the MAC addresses used to select a port. A router instead makes its IP forwarding decision at layer 3, the network layer.","Cloudflare · Network layers","https://developers.cloudflare.com/fundamentals/reference/network-layers/"],
 "signed":["Decode a signed register","A sensor returns the eight-bit word 1110 1100. Its data sheet specifies two’s complement with one count per unit. What signed number does the word represent?","counts",-20,0,"The most significant bit has weight −128. All other bit weights stay positive.","The set bits sum to −128 + 64 + 32 + 8 + 4 = −20. Another check starts with the unsigned value 236. Since the sign bit is set, subtract 256 to get −20.","Computation Structures · Information","https://computationstructures.org/notes/information/notes.html"],
 "logic":["Reduce a logic equation","For inputs A, B, C in that order, an output is one only for 100, 101, 110 and 111. How many input literals remain in its shortest sum-of-products expression? A literal is a variable or its complement.","literals",1,0,"Group the four ones on a Karnaugh map. Which input is unchanged?","For each value of B and C, the output is 1 exactly when A is 1. The four-cell group removes B and C. The result is F = A, with one literal. A single zero in that group would invalidate the reduction.","Computation Structures · Combinational logic","https://computationstructures.org/lectures/combinational/combinational.html"],
 "states":["Size a state register","A synchronous controller has nine distinct reachable states. With ordinary binary state encoding, what is the minimum number of one-bit flip-flops needed just to store its state?","flip-flops",4,0,"Find the smallest whole number b for which 2 raised to b is at least nine.","Three bits provide only eight codes. Four give sixteen, leaving seven unused codes. Define recovery from unused states in a real design. A one-hot design would allocate nine state bits.","Computation Structures · State machines","https://computationstructures.org/notes/fsms/notes.html"],
 "light":["Light on the work plane","A total of 9,600 lumens reaches a 24 m² work plane after all losses. What is the average illuminance?","lx",400,0.01,"One lux is one lumen per square meter. Use the light reaching the surface.","Divide the incident luminous flux by area. The mean is 9,600 / 24 = 400 lx. This number alone cannot tell you the minimum at a workstation or the uniformity across the room.","NIST · Lux","https://www.nist.gov/glossary-term/26871"],
 "demand":["Read a demand interval","During one fixed 15-minute billing interval, a site draws 600 kW for 5 minutes and 150 kW for 10 minutes. Find the average demand for that interval.","kW",300,0.01,"Compute energy in kWh, then divide by the duration in hours.","Energy is 600 × 5/60 + 150 × 10/60 = 75 kWh. Over 0.25 h the average is 300 kW. This is a single interval. Finding the billed demand also requires the tariff and the other intervals.","Oak Ridge · Electricity bills","https://info.ornl.gov/sites/publications/Files/Pub152386.pdf#page=12"],
 "kvar":["Correct displacement power factor","A balanced sinusoidal load takes 500 kW at 0.80 lagging power factor. Keeping real power fixed, what magnitude of capacitive reactive power raises it to 0.95 lagging? Round to one decimal place.","kvar",210.7,0.051,"For each power factor, compute Q = P tan(arccos PF). The capacitor supplies the difference.","Initial reactive power is 375 kvar. The target is about 164.34 kvar. Compensation is 375 − 164.34 ≈ 210.7 kvar. This ideal calculation omits harmonics and switching constraints. Actual bank selection needs a system study.","US DOE · Motor systems","https://www.energy.gov/sites/prod/files/2014/04/f15/amo_motors_guidebook_web.pdf#page=127"],
 "fiber":["Close a fiber link budget","The worst-case launch power is −3 dBm and receiver sensitivity is −18 dBm. The link has 12 km at 0.35 dB/km, two mated connector pairs at 0.5 dB each and four splices at 0.1 dB each. Reserve 3 dB for aging and repairs. What margin remains?","dB",6.4,0.01,"Subtract dBm levels to find the budget in dB. Subtract every loss and the reserve once.","The budget is −3 − (−18) = 15 dB. Physical losses total 4.2 + 1 + 0.4 = 5.6 dB. The margin after reserve is 15 − 5.6 − 3 = 6.4 dB. Also check maximum received power and dispersion separately.","Fiber Optic Association · Loss budgets","https://www.thefoa.org/tech/lossbudg.htm"],
 "code":["Guarantee error correction","The minimum Hamming distance of a binary block code is 5. Hamming distance counts the bit positions where two codewords differ. How many arbitrary bit errors in one word can a nearest-codeword decoder always correct?","errors",2,0,"Two error neighborhoods of radius t must remain disjoint, so 2t must be less than the minimum distance.","The largest integer with 2t below 5 is 2. A received word within two flips of the transmitted word is at least three away from any other codeword. For detection alone, as many as four flipped bits are guaranteed detectable.","Computation Structures · Error control","https://computationstructures.org/lectures/index.html"],
 "cache":["Budget a cache miss","A memory lookup always costs 2 ns. A miss adds 60 ns after that lookup. The cache hit rate is 95%. What is the average access time?","ns",5,0.001,"Only misses pay the additional penalty. The hit time applies to every access.","The miss fraction is 0.05. Average latency is 2 + 0.05 × 60 = 5 ns. Equivalently, weight 2 ns hits and 62 ns misses. A miss time quoted as a total would require different arithmetic.","Computation Structures · Memory hierarchy","https://computationstructures.org/lectures/caches/caches.html"],
 "cpi":["Estimate execution time","A processor executes 12 million instructions at 600 MHz. Three quarters take one cycle each and the rest take five cycles each. Assume no overlap or additional stalls. How long does the run take?","ms",40,0.001,"Weight cycles per instruction by how often each class runs, then divide total cycles by cycles per second.","Average cycles per instruction are 0.75 × 1 + 0.25 × 5 = 2. The run takes 24 million cycles at 600 million cycles per second, or 0.04 s = 40 ms. A clock frequency alone cannot determine execution time.","Computation Structures · Processor performance","https://computationstructures.org/lectures/lectures.pdf#page=351"],
 "schedule":["Check a preempted task","One processor runs the highest-priority ready job. A low-priority job released at t = 0 needs 7 ms of CPU time. Higher-priority jobs arrive at 2 ms and 7 ms and each needs 2 ms. Ignore switching overhead and blocking. When does the first job finish?","ms",11,0.001,"Track time actually spent executing the first job. A release at 7 ms still preempts it.","The first job runs from 0 to 2 ms and from 4 to 7 ms, completing 5 ms of work. The second interruption occupies 7 to 9 ms. Two more milliseconds finish the job at 11 ms, one millisecond late for a 10 ms deadline.","FreeRTOS · Scheduling","https://www.freertos.org/Documentation/02-Kernel/02-Kernel-features/01-Tasks-and-co-routines/04-Task-scheduling/"],
 "ring":["Find what a broken cable cuts off","Ten machines are wired in a line, each to the next. The cable between machine 4 and machine 5 breaks. How many machines can no longer reach machine 1?","machines",6,0,"Draw the line and mark the break. Count the machines on the far side.","Machines 5 to 10 are cut off, which is 6. One more cable from machine 10 back to machine 1 makes a ring. After the same break every machine still has a path, if the devices support ring recovery. In a star the same break would cut off one machine.","NIST SP 800-82 · Series and star links between stations","https://csrc.nist.gov/pubs/sp/800/82/r3/final"],
 "wan":["Send a file to another site","Two sites each have a local network that runs at 1,000 Mbit/s. A rented line of 50 Mbit/s joins them through a router at each end. How long does a file of 600 megabytes take from one site to the other? Ignore headers.","s",96,0.05,"Which part of the path is the slowest? Convert bytes to bits.","The rented line is the wide area link, and it sets the pace. The file has 600 × 8 = 4,800 megabits. At 50 Mbit/s that takes 96 s. Inside one site the same file needs 4.8 s. Real transfers take longer, because headers and waiting for replies use part of the time.","NIST glossary · Wide area network","https://csrc.nist.gov/glossary/term/wide_area_network"],
 "alerts":["How many alerts are real?","A monitor checks 200,000 events per day. Twenty of them are attacks. It flags 95% of the attacks and 0.1% of the harmless events. What percentage of its alerts are real attacks? Round to one decimal place.","%",8.7,0.051,"Count the real alerts and the false alerts apart. Then divide the real ones by all of them.","Real alerts are 20 × 0.95 = 19. False alerts are 199,980 × 0.001 = 200. So 19 of 219 alerts are real, which is 8.7%. Harmless events are so common that even a small error rate gives most of the alerts. A firewall blocks traffic. A monitor only reports it, so plan the time to read about 219 alerts a day.","NIST SP 800-94 · Intrusion detection","https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-94.pdf"],
 "goals":["Which security goal was broken?","Four things happen at a plant. A copy of the customer list appears on a public site. A flood of traffic keeps operators off the control screen. Someone changes a temperature limit without permission. A former employee reads secret recipes. How many of the four break confidentiality?","events",2,0,"Confidentiality means that only the right people can read the data. Ask of each event whether the wrong person could read something.","The customer list and the recipes were read by the wrong people. That breaks confidentiality, so the answer is 2. The changed limit breaks integrity. The flood breaks availability. In a plant the last two are often the more dangerous ones.","NIST glossary · Confidentiality","https://csrc.nist.gov/glossary/term/confidentiality"],
 "lockout":["Slow down a guessing attack","A login needs a code of 4 digits. After every 5 wrong tries it locks for 15 minutes. An attacker never stops and tries every code once. How many days does it take to try all of them? Count one lock for each group of 5 and ignore the time for typing. Round to one decimal place.","days",20.8,0.051,"How many groups of 5 tries are there? Each group costs 15 minutes.","There are 10⁴ = 10,000 codes, so 2,000 groups. 2,000 × 15 minutes = 30,000 minutes, or 20.8 days. On average the code is found in half that time. So the lock helps, but it is not enough alone. Limit the total number of failures, use longer codes and let someone read the alerts. A lock can also shut out the real user, so plan a safe way back in.","NIST SP 800-63B · Limits on failed logins","https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#throttle"],
 "battery":["Size a battery for exit lights","A stairway has 12 emergency lights of 8 W each. The fire code asks for 90 minutes of light after the power fails. The battery may give only 80% of its rated energy. What rated energy does it need?","Wh",180,0.05,"Find the energy for the lights first. Then allow for the part of the battery that you may not use.","The lights take 12 × 8 = 96 W. In 1.5 hours they use 144 Wh. Divide by 0.80 to get 180 Wh. Keep this wiring apart from the normal wiring. The 90 minutes come from the fire code that a city adopts. Article 700 of the National Electrical Code also has rules for these systems. Check the editions that apply. Batteries lose capacity with age and in the cold, so a real design adds a margin.","Colorado Springs Fire Department · Emergency lighting","https://coloradosprings.gov/node/66281"],
 "utf8":["Size a text buffer","A C program stores the text “R = 4.7 kΩ ±5%” in UTF-8. The text has 14 characters, counting the spaces. How many bytes does it need, with the zero byte at the end?","bytes",17,0,"Which characters are not in ASCII? In UTF-8 the codes from 128 to 2,047 take two bytes.","Twelve characters are in ASCII and take one byte each. The signs Ω and ± take two bytes each. That is 12 + 4 = 16 bytes, and the zero byte makes 17. If you count 14 characters and the zero byte, you reserve only 15 bytes. The program then writes past the end of the buffer. Unicode also has a separate ohm sign that looks the same and takes three bytes.","RFC 3629 · UTF-8","https://www.rfc-editor.org/rfc/rfc3629.html"],
 "dose":["Keep a dose under a limit","A small sealed radiation source gives a dose of 40 mrem per hour at a distance of 1 m. The mrem is a unit of radiation dose. The dose rate falls with the square of the distance. A technician must work near it for 6 hours, and the plan allows 20 mrem for the job. What is the shortest distance that keeps to the plan? Round up to two decimal places, so that the dose stays under the limit.","m",3.47,0.006,"Find the dose for the whole job at 1 m. How many times too large is it?","At 1 m the job gives 40 × 6 = 240 mrem. That is 12 times too much, so the square of the distance must be 12. The distance is √12 = 3.464 m, so 3.47 m is enough. At 3.46 m the dose would be just above 20 mrem. In half the time, 2.45 m would do. Distance and time are two ways to lower a dose, and a shield is the third. For comparison, the US limit is 5,000 mrem in a year for radiation workers and only 100 mrem for the public. In real work a radiation safety officer sets the plan, and a meter checks the dose rate.","OSHA · Control of ionizing radiation","https://www.osha.gov/ionizing-radiation/control-prevention"],
 "learn":["Price the fourth unit","The first control panel of a new design takes 400 hours of work. Each time the unit number doubles, the hours per unit fall to 90%. Labor costs $50 per hour. Overhead, such as rent and management, adds 120% of the labor cost. What do labor and overhead cost for unit 4?","$",35640,0.05,"From unit 1 to unit 4 the number doubles twice. Find the hours first.","Unit 2 takes 400 × 0.9 = 360 hours, and unit 4 takes 360 × 0.9 = 324 hours. Labor is 324 × $50 = $16,200. Overhead is 1.2 × $16,200 = $19,440. Together that is $35,640. This is called a learning curve. If you price unit 4 like unit 1, you ask for 23% too much. The 90% must come from earlier jobs of the same kind.","US Government Accountability Office · Cost estimating guide","https://www.gao.gov/assets/d20195G.pdf"],
 "risk":["Add up a list of risks","A project has three risks. A transformer may arrive late, with a chance of 30% and a cost of $80,000. A test with the customer may fail, with a chance of 10% and a cost of $250,000. Cable trays may have to be moved, with a chance of 50% and a cost of $24,000. What is the expected cost of all three, in thousands of dollars?","thousand $",61,0.05,"Multiply each chance by its cost. Then add.","0.30 × 80 = 24. 0.10 × 250 = 25. 0.50 × 24 = 12. The sum is 61 thousand dollars. The least likely risk has the largest share, so do not rank risks by their chance alone. The expected cost is an average over many projects. In one project each risk costs either nothing or the full amount. So each one also needs a person who watches it and a plan for the day it happens.","US Government Accountability Office · Cost estimating guide","https://www.gao.gov/assets/d20195G.pdf"],
 "unbal":["Measure voltage unbalance","You measure 480 V, 468 V and 462 V between the three lines at a motor. The unbalance is the largest difference from the average, as a percentage of the average. How large is it? Round to two decimal places.","%",2.13,0.006,"Find the average of the three readings first.","The average is (480 + 468 + 462) / 3 = 470 V. The largest difference is 480 − 470 = 10 V. So the unbalance is 100 × 10 / 470 = 2.13%. The US Department of Energy advises not to exceed 1% at the motor. It estimates the extra heating as 2 × 2.13² = 9% of the normal temperature rise. Look for single-phase loads that all hang on one line, or for an open phase, a line that has lost its connection.","US Department of Energy · Motor tip sheet 7","https://www.energy.gov/sites/prod/files/2014/04/f15/eliminate_voltage_unbalanced_motor_systemts7.pdf"],
 "duty":["Can this breaker stop the fault?","A three-phase transformer has 1,500 kVA, 480 V on the output side and an impedance of 5.75%. This means that with a shorted output, 5.75% of the normal input voltage already drives the full-load current. Assume that the grid holds its voltage and that no motors are running. How much current flows into a three-phase short circuit right at its output? Round to one decimal place.","kA",31.4,0.051,"The full-load current is the power divided by √3 and by the voltage. How many times 5.75% is the full voltage?","Full load is 1,500,000 / (√3 × 480) = 1,804 A. In a short circuit only the impedance limits the current: 1,804 / 0.0575 = 31,400 A, or 31.4 kA. The interrupting rating of a breaker or fuse is the largest current that it can stop safely. Here it must be at least 31.4 kA at 480 V. A breaker rated for 25 kA could burst. This is a first check and not the final choice. Three things make it worse: running motors add current for a moment, the real impedance can be a little below the nameplate value, and the first cycles can be lopsided. The real grid makes it better, because it lowers the current. A full study includes all of this.","OSHA 1910.303 · Interrupting rating","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.303"],
 "arc":["Clear the fault faster","A study finds that an electric arc at a switchboard would give 5.4 cal/cm² of heat (calories per square centimeter) at the place where a worker stands. The breaker would clear the fault, which means stop the current, in 0.30 s. Assume that the heat grows in proportion to the time. A new setting clears the fault in 0.05 s. How much heat would reach that place then? Round to two decimal places.","cal/cm²",0.9,0.006,"What fraction of the old time is the new time?","5.4 × 0.05 / 0.30 = 0.90 cal/cm², one sixth of the heat. That can still burn. OSHA gives 1.2 to 1.5 cal/cm² as the level for burn injury, but do not read 0.90 as safe. A study has errors, and a very short arc may burn bare skin with less. The faster setting does not make work on live equipment safe. An arc also throws metal and makes a pressure wave. Switch off first. If that is impossible, a new study, the warning label on the equipment and the work rules decide what is allowed.","OSHA 1910.269 Appendix E · Arc protection","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.269AppE"],
 "creep":["Find the weak part of a barrier","A gate driver, a chip that switches a power transistor, separates 800 V RMS from the control side. Creepage is the shortest path between the two sides along the surface. This barrier must be reinforced, which takes twice the basic creepage. Material group I resists leakage along its surface best. For this voltage and pollution degree 2, which is usual in offices, a table gives a basic creepage of 4.0 mm for material group I, 5.6 mm for group II and 8.0 mm for group III. The driver is made of group I material. The circuit board is group III. How much creepage does the board need?","mm",16,0.05,"Which material does the path on the board run along?","The path runs along the board, so use group III: 2 × 8.0 = 16.0 mm. The body of the driver needs only 2 × 4.0 = 8.0 mm, and its pins may be just that far apart. Then the board fails although the part is fine. A slot under the part, at least 1 mm wide here, a tested coating or a better board material can solve it. Check the clearance, the shortest path through air, as well.","Texas Instruments · Clearance and creepage","https://www.ti.com/lit/pdf/slup419"],
 "erlang":["How many callers hear a busy tone?","On average, 30 calls arrive per hour, and each one lasts 4 minutes. There are 4 lines. A call that finds all lines busy is lost. The chance is B = (A⁴/4!) / (1 + A + A²/2! + A³/3! + A⁴/4!). Here A is the average number of calls that would be going on if no call were lost. What percentage of the calls is lost? Round to one decimal place.","%",9.5,0.051,"Find A first. How many hours of calls arrive in one hour?","A = 30 × 4/60 = 2. This is the offered load, and its unit is the erlang. The five terms are 1, 2, 2, 1.333 and 0.667, and their sum is 7. So B = 0.667 / 7 = 9.5%. A fifth line would lower it to 3.7%. The formula is called Erlang B. It assumes that calls arrive at random and that lost callers do not try again at once.","MIT OpenCourseWare 6.263 · Lectures 5 and 6","https://ocw.mit.edu/courses/6-263j-data-communication-networks-fall-2002/resources/lectures5_6/"],
 "gray":["Read a shaft position","A sensor on a shaft gives its position in a 4-bit Gray code. In this code only one bit changes from one position to the next. You make it from a binary number: shift the number right by one bit and XOR it with the original. XOR gives 1 where two bits differ and 0 where they are equal. The sensor shows 1101. Which position is it, from 0 to 15?","position",9,0,"The first bit stays the same. Each next binary bit is the binary bit before it XOR the next bit of the code.","The first bit is 1. Then 1 XOR 1 = 0, 0 XOR 0 = 0 and 0 XOR 1 = 1. The binary number is 1001, which is 9. Check it the other way: 1001 XOR 0100 = 1101. Position 8 has the code 1100, one bit away. So if the shaft stops between two positions, the reading is wrong by one step at most.","NIST Dictionary of Algorithms · Gray code","https://xlinux.nist.gov/dads/HTML/graycode.html"],
 "avail":["What does a second database buy?","A service needs a load balancer, which shares out the requests, and a database. Each one works 99.9% of the time, and they fail independently. You add a second database, and either one is enough. For how many hours per year is the service down now? A year has 8,760 hours. Round to two decimal places.","hours",8.77,0.006,"The databases are down only when both fail at once. The load balancer still has no spare.","Both databases are down for 0.001 × 0.001 of the time, so one of them works 99.9999% of the time. The service works 0.999 × 0.999999 = 99.8999% of the time. That leaves 8,760 × 0.001001 = 8.77 hours. Before, it was 8,760 × (1 − 0.999²) = 17.51 hours. Almost all that is left comes from the load balancer, so add a second one next. In real systems failures are often not independent, for example when both copies share one power supply.","AWS · Availability with redundancy","https://docs.aws.amazon.com/whitepapers/latest/availability-and-beyond-improving-resilience/availability-with-redundancy.html"],
 "chain":["Three interrupts at once","An interrupt makes a processor leave the main program and run a short function, the handler. This processor needs 12 clock cycles to enter a handler and 12 to return from it. If another interrupt is waiting at the end of a handler, the processor goes straight to the next one, and that takes 6 cycles. Three interrupts arrive at the same time. Each handler itself runs for 40 cycles. After how many cycles does the main program continue?","cycles",156,0,"It enters once and returns once. How often does it go straight to the next handler?","12 to enter, 3 × 40 for the handlers, 2 × 6 between them and 12 to return: 156 cycles. If each handler returned first, it would take 3 × (12 + 40 + 12) = 192. Going straight on is called tail-chaining. On entry the processor saves at least eight registers, its small stores for numbers, and on return it restores them. Going straight on skips both steps. The numbers are those of an Arm Cortex-M3 with memory that never makes it wait. Slow flash adds cycles.","Interrupt blog · Exceptions on Cortex-M","https://interrupt.nordicsemi.com/blog/arm-cortex-m-exceptions-and-nvic"],
 "tmr":["Let three channels vote","A controller has three equal channels that do the same work, and a voter that takes the majority. It works as long as at least two channels work. Each channel lasts the whole mission with a probability of 0.90. They fail independently, and the voter never fails. How likely is it that the controller works, in percent? Round to one decimal place.","%",97.2,0.051,"Add the chance that all three work and the chance that exactly two work.","All three work: 0.9³ = 0.729. Exactly two work: any of the three can be the one that fails, so 3 × 0.9² × 0.1 = 0.243. The sum is 0.972, or 97.2%. Voting helps only if one channel is better than 0.5. With 0.4 for each channel the result would be 35.2%, worse than one channel alone. Voting does not help when all three have the same fault, such as the same software error.","University of Illinois ECE 313 · Lecture 8","https://courses.grainger.illinois.edu/ece313/fa1999MW/Lectures/lec8.pdf"],
 "regress":["Which tests must run again?","A change touches three modules, which are parts of a program. 18 tests reach module A, 12 reach B and 9 reach C. Of these, 5 reach both A and B, 3 reach both A and C, and 2 reach both B and C. One test reaches all three and is part of all these numbers. You run each test that reaches a changed module, and no test runs twice. How many tests is that?","tests",30,0,"Add the three numbers. Which tests did you count twice?","18 + 12 + 9 = 39 counts some tests twice. Subtract the pairs: 39 − (5 + 3 + 2) = 29. The test that reaches all three was added three times and taken away three times, so add it once: 30 tests. Such a repeat after a change is called regression testing. The list of which test reaches which module can be wrong. So run all tests before a release if you can. Tests of safety functions run again after every change.","NASA Software Engineering Handbook · Regression testing","https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695526/SWE-191+-+Software+Regression+Testing"],
 "budget":["Does the data arrive in time?","A sensor and a logic chip share a clock of 100 MHz. The sensor sends new data at most 5.5 ns after a clock edge. The trace on the board takes 1.2 ns. The logic chip needs the data 2.0 ns before the next clock edge. The clock may reach the logic chip up to 0.3 ns earlier than the sensor. How much time is left over?","ns",1,0.006,"Start with one clock period. Subtract everything that uses up time.","One period is 10 ns. 10 − 5.5 − 1.2 − 2.0 − 0.3 = 1.0 ns is left over. This rest is called slack. At 125 MHz the period is only 8 ns, and the slack would be −1.0 ns, so the data would come too late. The numbers come from three people: the maker of the sensor, the designer of the board and the designer of the chip. Write them in one shared budget. The data must also stay for a short time after the edge. This hold time needs its own check with the shortest delays.","MathWorks · Synchronous interface timing","https://www.mathworks.com/help/signal-integrity/ug/synchronous-interface-timing.html"],
 "matrix":["Make a test plan smaller","A test plan for a relay has five factors with two settings each: supply voltage, temperature, load, firmware version and cable length. It tries every combination, and each run takes 20 minutes. A review shows that the cable length cannot change the result, so it stays fixed. How many hours does that save? Round to two decimal places.","hours",5.33,0.006,"Each factor with two settings doubles the number of runs.","Five factors need 2⁵ = 32 runs, and four need 2⁴ = 16. The review saves 16 runs of 20 minutes. That is 320 minutes, or 5.33 hours. For five or more factors, the US standards institute NIST advises a plan that tries only a chosen part of the combinations. Such a plan can miss a fault that needs one special combination. Hold the review before you book the lab, and write down why the cable length does not matter.","NIST Engineering Statistics Handbook · Full factorial designs","https://www.itl.nist.gov/div898/handbook/pri/section3/pri333.htm"],
 "sds":["Find it on the safety data sheet","A safety data sheet describes one chemical in 16 numbered sections, always in the same order. You will clean circuit boards with a solvent. You want to know the exposure limits and which protective equipment the maker names. Which section holds both? Give its number.","section",8,0,"Section 4 is first aid, section 5 is fire and section 6 is spills. Handling and storage comes next. Exposure controls follow right after that.","Section 8, exposure controls and personal protection. It lists the exposure limits, then controls such as ventilation, then the protective equipment. The equipment comes last for a reason. The US safety institute NIOSH ranks five kinds of control: remove the hazard, replace it, use engineering controls such as ventilation, set rules for the work, and last protective equipment. Gloves and goggles only help when they are worn correctly every time. So first ask whether a safer product or better ventilation solves the problem.","OSHA · Safety data sheets, 29 CFR 1910.1200 Appendix D","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.1200AppD"],
 "cash":["Savings that come at uneven times","A new drive saves $4,000 at the end of year 1 and $6,000 at the end of year 2. In year 3 it is rebuilt and saves nothing. At the end of year 4 it saves $5,000. The interest rate is 8% per year. What are these savings worth today, in thousands of dollars? Round to two decimal places.","thousand $",12.52,0.006,"Discount each amount by itself. The exponent is the year in which it arrives.","4,000/1.08 = 3,704. 6,000/1.08² = 5,144. 5,000/1.08⁴ = 3,675. Year 3 adds nothing, but the last amount still waits four years. With the exponent 3 you would get 12.82 thousand. The sum is $12,523, or 12.52 thousand. The formula for equal yearly amounts does not fit here, because the amounts differ and one year is empty.","OpenStax · Principles of Finance, 9.1 Timing of cash flows","https://openstax.org/books/principles-finance/pages/9-1-timing-of-cash-flows"],
 "range":["Give the estimate as a range","An estimate for a control panel has $22,000 of material and 400 hours of labor at $95 per hour. The labor hours are the uncertain part. They may be as low as 340 or as high as 520. What is the high end of the estimate, in thousands of dollars?","thousand $",71.4,0.05,"Keep the material fixed. Put the largest number of hours into the same sum.","The base estimate is 22,000 + 400 × 95 = $60,000. With 340 hours it is $54,300 and with 520 hours it is $71,400. So the estimate is 60 thousand, with a range from 54.3 to 71.4 thousand. If you scale the whole sum by 520/400, you get 78 thousand. That is wrong, because the material does not grow with the hours. The range is not even: 5.7 thousand below and 11.4 thousand above. An estimate without its range hides that.","US Department of Energy · Cost Estimate Development Handbook, sensitivity analysis","https://www.energy.gov/sites/default/files/2024-08/Cost%20Estimating%20Handbook_Rev2_Sept_2023.pdf"],
 "register":["Find the holes in a risk list","A project keeps a list of its risks. Each entry needs four things: a chance, a cost, a plan and the name of one person who watches it. (1) The transformer arrives late: 30%, $80,000, order early, Kim. (2) The customer test fails: 10%, $250,000, test at our own site first, the whole team. (3) Cable trays are in the way: 50%, $24,000, no plan yet, Ana. (4) Copper gets more expensive: 40%, $30,000, agree on the price now, Omar. (5) The permit comes late: 20%, cost unknown, ask the city in May, Lee. How many entries are incomplete?","entries",3,0,"Check all four things in each entry. Who exactly watches the risk?","Three. Entry 2 names the whole team. When everybody watches a risk, often nobody does. Entry 3 has no plan. Entry 5 has no cost, so nobody can add it to the expected cost of the project. Such a list is called a risk register. The guide below puts the chance, the effect and the action into it. This exercise adds one name for each risk, so that somebody acts when the risk becomes real.","US Government Accountability Office · Cost estimating guide, page 142","https://www.gao.gov/assets/d20195G.pdf"],
 "pcrel":["Find the number after the move","A program holds a number at address 148, close to its own code. Three load instructions read it. The first holds the full address 148. The second adds 8 to a register that the program sets to 140. The third sits at address 100 and adds 48 to its own address. Now the whole program, with the number, is copied to a place 500 addresses higher. Nothing in it is changed. From which address does the third load read now?","address",648,0,"The third load has moved too. Where does it sit now?","The third load now sits at address 600 and reads 600 + 48 = 648. That is the copy of the number. The first two still read address 148, the old place, because the numbers in them did not change. So code that counts from its own address can run anywhere in memory. The processor keeps the address of the instruction in the program counter (PC), so this is called PC-relative addressing. A RISC-V processor uses two instructions for it. The first adds the large part of the distance to the value of the PC and puts the sum into a register. The second adds the small rest and loads from there.","RISC-V · Unprivileged specification, base integer instructions (AUIPC)","https://docs.riscv.org/reference/isa/v20260120/unpriv/rv32.html"],
 "tunnel":["A thicker barrier lets less through","An electron meets an oxide layer. It does not have enough energy to climb over it, but it can still tunnel through. For a barrier that lets very little through, the chance falls with the thickness L as e to the power −2βL. For this layer β is 5.12 per nanometer. The layer is made 0.1 nm thicker. By what factor is the chance multiplied? You do not need the old thickness. Round to two decimal places.","times",0.36,0.006,"Divide the new chance by the old one. Which part of the exponent is left?","Divide the new chance by the old one. The old thickness cancels, and only the extra 0.1 nm stays in the exponent: e^(−2 × 5.12 × 0.1) = e^(−1.024) = 0.36. If you forget the 2, you get 0.60. One tenth of a nanometer is less than the width of a silicon atom, and it removes almost two thirds of the current. β grows with the square root of the energy that the electron lacks. For 1 eV it is 5.12 per nanometer.","OpenStax · University Physics volume 3, 7.6 Quantum tunneling","https://openstax.org/books/university-physics-volume-3/pages/7-6-the-quantum-tunneling-of-particles-through-potential-barriers"],
 "depend":["A source that follows a current","A 3 V source feeds node A through 2 kΩ. Call the current through this resistor i. It flows toward A. A second source pushes a current of 3 × i into node A. It is a dependent source: its current follows i. From A a resistor of 1 kΩ leads to ground. What is the voltage at A?","V",2,0.005,"Write the node equation as usual. Then express i by the voltage at A.","Let v be the voltage at A. The currents into A are i and 3i, so 4i flows through the 1 kΩ: v = 4i × 1 kΩ. The 2 kΩ resistor gives i = (3 − v) / 2 kΩ. Put this into the first equation: v = 2 × (3 − v) = 6 − 2v. So 3v = 6 and v = 2 V. Check: i = 0.5 mA, the dependent source adds 1.5 mA, and 2 mA through 1 kΩ gives 2 V. If you count only 3i and forget i itself, you get 1.8 V. Without the dependent source the divider would give 1 V. A dependent source needs no new rule. It adds one more equation, the one that says what it follows.","MIT OpenCourseWare 6.071 · Dependent sources","https://ocw.mit.edu/courses/6-071j-introduction-to-electronics-signals-and-measurement-spring-2006/6368191df1e351ef3d3677ee0312fefc_06_dep_source1.pdf"],
 "zmix":["A load in series and in parallel","A load is a 30 Ω resistor in series with a pair in parallel. The pair is a 40 Ω resistor and a coil with a reactance of 40 Ω. What is the magnitude of the impedance of the whole load, in ohms? Round to one decimal place.","Ω",53.9,0.06,"Reduce the pair first, as a complex number. Then add the 30 Ω and find the magnitude.","The pair: 40 × j40 / (40 + j40). Multiply top and bottom by 40 − j40. This gives (64,000 + j64,000) / 3,200 = 20 + j20 Ω. Add the series resistor: 50 + j20 Ω. Its magnitude is √(50² + 20²) = 53.9 Ω at an angle of 21.8°. The pair alone has a magnitude of 28.3 Ω. If you add the magnitudes, you get 30 + 28.3 = 58.3 Ω. That is wrong, because the two parts have different angles.","LibreTexts · Fiore, AC Electrical Circuit Analysis, chapter 4","https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/AC_Electrical_Circuit_Analysis:_A_Practical_Approach_(Fiore)/04:_Series-Parallel_RLC_Circuits"],
 "settle":["Fast enough to settle","A position loop behaves like a second-order system with a damping ratio of 0.6. After a step it must stay within 2% of its final value from 0.5 s on. Use the estimate that the settling time is 4 divided by (damping ratio × natural frequency). Which natural frequency gives a settling time of 0.5 s, in rad/s? Round to one decimal place.","rad/s",13.3,0.06,"Solve the estimate for the natural frequency.","4 / (0.6 × 0.5 s) = 13.3 rad/s. By this estimate the loop needs at least this much. If you leave out the damping ratio, you get 8 rad/s, which is too slow. The damping ratio alone sets the overshoot, here 9.5%. Damping ratio times natural frequency sets how fast the loop settles. Here the estimate is on the safe side. The exact response settles in 0.45 s. At a damping ratio of 0.7 the estimate is about 4% too short, so check the real curve.","University of Washington · Second-order step response","https://faculty.washington.edu/chx/teaching/fbintro/lec07-second-order-step-response/"],
 "pcm":["Voices as numbers","A telephone link turns each voice into numbers: 8,000 samples per second with 8 bits each. This is pulse code modulation (PCM). The link carries 12 voices at once. What bit rate does it need, in kbit/s?","kbit/s",768,0,"Find the rate of one voice first.","One voice: 8,000 × 8 = 64,000 bit/s, or 64 kbit/s. Twelve voices: 12 × 64 = 768 kbit/s. In a bit rate, k means 1,000 and not 1,024. A real link needs a few more bits to mark the start of each group of samples. The receiver turns each number back into a voltage, and a filter smooths the steps. This can rebuild tones below half the sampling rate, here 4 kHz. Anything higher must be filtered out before the samples are taken. Otherwise it comes back as a false tone.","RFC 3551 · RTP profile for audio, sections 4.5.4 and 4.5.14","https://www.rfc-editor.org/rfc/rfc3551.txt"],
 "prefix":["The longest match wins","A router knows four routes. 10.0.0.0/8 leaves through port 1. 10.32.0.0/13 leaves through port 2. 10.32.0.0/20 leaves through port 3. Everything else, 0.0.0.0/0, leaves through port 4. A packet for 10.32.17.5 arrives. Through which port does it leave?","port",2,0,"A /20 fixes the first 20 bits. Which values of the third number does 10.32.0.0/20 cover?","Three routes match: /0, /8 and /13. The /13 covers 10.32.0.0 to 10.39.255.255. The /20 does not match. It fixes the first two numbers, which are 16 bits, and 4 bits of the third. The 4 free bits count from 0 to 15. So it covers only 10.32.0.0 to 10.32.15.255, and 17 lies outside. Among the routes that match, the longest prefix wins, because it is the most exact. That is the /13, port 2. The order of the list plays no role.","RFC 4632 · Classless Inter-domain Routing, section 5.1","https://www.rfc-editor.org/rfc/rfc4632.txt"],
 "sensor":["What only the laptop can see","An attack leaves four traces. A program that nobody installed starts on a laptop. A settings file on the laptop changes. The laptop opens an encrypted connection to an unknown server. A log entry on the laptop is deleted. A sensor on the network sees the traffic between machines but cannot read encrypted content. How many of the four traces does the network sensor miss completely?","traces",3,0,"Which of the four ever travel over the network?","Three. The new program, the changed file and the deleted log entry happen inside the laptop. The connection is the only trace on the network. There the sensor sees both addresses, the time and the amount of data, but not the content. So use both: a sensor on the network, and a sensor on each laptop and server. Such a machine is called an endpoint. Both sensors raise false alarms and both miss things, so someone must tune them and read the alerts.","NIST SP 800-94 · Guide to intrusion detection and prevention systems","https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-94.pdf"],
 "scope":["Stay inside the permission","A company plans a penetration test. In such a test, testers from inside or outside the company try to break in, to find weak points before an attacker does. The signed plan allows a scan of the whole office network. It allows an attempt to break in only on 3 web servers and 2 mail servers. The scan shows 9 machines that answer: the 5 named ones, 3 printers and 1 server that nobody recognizes. On how many machines may the testers try to break in?","machines",5,0,"What gives the testers the right to test at all?","Five, the ones that the plan names for this step. A port scan only lists which services answer. It finds no weak point by itself, and it gives no permission for the next step. The printers belong to the company but are not named, so the testers ask first. Nobody knows who owns the last server, so they report it and leave it alone. Without written permission, the scan and the attempt would both be attacks. The defender learns something from the list alone: one server is running that nobody knew about.","NIST SP 800-115 · Technical guide to information security testing and assessment","https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf"],
 "disk":["Wait for the disk to turn","A hard disk turns 7,200 times per minute. Its arm needs 9 ms on average to reach the right track. Then the disk must turn until the data passes the head, on average half a turn. Reading 4 kB at 105 MB/s takes almost no time. How long does one read at a random place take on average, in milliseconds? Round to one decimal place.","ms",13.2,0.06,"How long does one turn take? Add half of it to the time of the arm.","One minute is 60,000 ms, so one turn takes 60,000 / 7,200 = 8.33 ms and half a turn 4.17 ms. The transfer takes 4 kB / 105 MB/s = 0.04 ms. The sum is 9 + 4.17 + 0.04 = 13.2 ms. With a whole turn you would get 17.4 ms. With one request at a time, this disk manages about 75 random reads per second, however fast its interface is. With many requests waiting, it can sort them and do more. A solid-state drive has no arm and no turning disk, so it does not wait in this way.","Arpaci-Dusseau · Operating Systems: Three Easy Pieces, Hard disk drives","https://pages.cs.wisc.edu/~remzi/OSTEP/file-disks.pdf"],
 "mmio":["Change two bits of a register","A device has a control register at a fixed memory address. A program reads the value 1010 0101 from it. It must set bit 3 to start the device and clear bit 5, and leave the other bits as they are. Bit 0 is the rightmost bit. Which value does the program write back, as a decimal number?","decimal",141,0,"Write the eight bits down. Change bit 3 to 1 and bit 5 to 0. Then add the weights.","1010 0101 is 165. Bit 3 is 0 and has the weight 8, so setting it adds 8. Bit 5 is 1 and has the weight 32, so clearing it takes away 32. The result is 1000 1101, or 141. If you count the rightmost bit as bit 1, nothing changes and you get 165. In code: OR with 0000 1000, then AND with 1101 1111. The processor uses its normal load and store instructions, because the registers of the device have memory addresses. Take care with interrupts. If an interrupt changes the same register between the read and the write, its change is lost.","Arpaci-Dusseau · Operating Systems: Three Easy Pieces, I/O devices","https://pages.cs.wisc.edu/~remzi/OSTEP/file-devices.pdf"],
 "lagrange":["Two cables share one current","Two cables run side by side and carry 100 A together. Cable 1 has 0.20 Ω and carries the current I1. Cable 2 has 0.30 Ω and carries I2. The heat loss in watts is P = 0.20 × I1² + 0.30 × I2². The two currents must add up to 100 A. Such a rule is called a constraint. Which current I1 gives the smallest loss?","A",60,0.01,"At the best split, moving a little current from one cable to the other changes nothing. So both losses grow equally fast with their current. The slope of 0.20 × I1² is 0.40 × I1, and the slope of 0.30 × I2² is 0.60 × I2. Set them equal.","The method is called Lagrange multipliers. It compares the slopes of the loss with the slopes of the constraint, the sum I1 + I2. The slopes of the loss are 0.40 × I1 and 0.60 × I2. The slopes of the sum are 1 and 1, because it grows by 1 A for each ampere more in either cable. At the best point, each slope of the loss equals the slope of the sum times one common factor λ (lambda). So 0.40 × I1 = λ and 0.60 × I2 = λ. This means 0.40 × I1 = 0.60 × I2, or I1 = 1.5 × I2. With I1 + I2 = 100 this gives I1 = 60 A and I2 = 40 A.\nThe loss is 0.20 × 3,600 + 0.30 × 1,600 = 1,200 W. An equal split would lose 1,250 W. If you swap the two currents, it is 1,400 W.\nNow look at λ. It is 24 W per ampere for both cables, twice their voltage of 12 V. So equal slopes mean equal voltages, and two cables in parallel always have the same voltage. With direct current nature finds this split by itself. The current divider, the rule for two resistors in parallel, gives the same answer. With alternating current the inductance of the cables changes the split.\nThe method is worth learning for problems where no circuit law helps, such as sharing a load between two generators with different fuel costs.","OpenStax · Calculus Volume 3, 4.8 Lagrange multipliers","https://openstax.org/books/calculus-volume-3/pages/4-8-lagrange-multipliers"],
 "gradient":["From a potential to a field in three directions","The electric potential is the voltage at each point of a region. Here it is V = 3x² − 2yz, in volts, with x, y and z in meters. The electric field is the negative gradient of V. The gradient is the list of the three slopes of V, one for each direction. How strong is the field at the point x = 1, y = 2, z = 1, with all three directions taken together? Round to two decimal places.","V/m",7.48,0.006,"Take the slope along x, then along y, then along z. Each time treat the other two letters as fixed numbers. The strength is the length of the three parts together: add their squares and take the root.","The slopes of V are 6x along x, −2z along y and −2y along z. The field is the negative of each: −6x, 2z and 2y. At the point this is (−6, 2, 4) V/m. The strength is √(36 + 4 + 16) = √56 = 7.48 V/m.\nThe three parts stand at right angles, so they add as squares. If you add them as plain numbers, you get 0, though the field is strong. If you stop after x, you get 6 V/m. The field points toward falling potential. Check one part with numbers: from x = 1 to x = 1.01 the potential rises by 0.06 V, so the field along x is about −6 V/m.","OpenStax · University Physics Volume 2, 7.4 Determining field from potential","https://openstax.org/books/university-physics-volume-2/pages/7-4-determining-field-from-potential"],
 "exclusive":["Two machines, only one can be bought","A shop needs one new machine and has two offers. Machine A costs $10,000 and saves $4,500 at the end of each year for 3 years. Machine B costs $20,000 and saves $8,700 at the end of each year for 3 years. Money costs the shop 10% interest per year, so $1.10 in one year is worth $1.00 today. The net present value is what all savings are worth today, minus the price. The better machine is the one with the higher value. What is its net present value, in thousands of dollars? Round to two decimal places.","thousand $",1.64,0.006,"Divide each saving by 1.10 once for each year of waiting. Do this for both machines and compare the results in dollars.","One dollar a year for 3 years is worth 1/1.10 + 1/1.21 + 1/1.331 = 2.4869 dollars today. Here 1.21 is 1.10 × 1.10, and 1.331 is 1.21 × 1.10. Machine A: 4,500 × 2.4869 − 10,000 = $1,191. Machine B: 8,700 × 2.4869 − 20,000 = $1,636. B is better, 1.64 thousand.\nProjects like these, of which only one can be chosen, are called mutually exclusive. Now compare the rate of return, the interest rate at which a machine just pays for itself. It is 16.6% for A and 14.6% for B. By this measure A looks better. But a percentage does not say how many dollars it applies to.\nCheck it in a second way. B costs $10,000 more than A and saves $4,200 more each year. This extra $10,000 has a net present value of 4,200 × 2.4869 − 10,000 = $445, so it pays to spend it. Do not add the value of A to the value of B. Only one machine is bought.\nBoth machines work for 3 years, so the two values can be compared directly. If one lasts longer, compare the value per year, with the interest counted in. It is not enough to divide by the years.","OpenStax · Principles of Finance, 16.5 Choosing between projects","https://openstax.org/books/principles-finance/pages/16-5-choosing-between-projects"],
 "expand":["A ceramic part on a board that grows faster","A ceramic part is 30 mm long and is soldered flat onto a circuit board. For each degree of warming, the ceramic grows by 6.7 millionths of its length and the board by 18 millionths. Both warm up by 100 °C. By how many micrometers (µm, thousandths of a millimeter) does the board grow more than the part, over the 30 mm? Round to one decimal place.","µm",33.9,0.051,"Growth = millionths for each degree × length × rise in temperature. Only the difference between board and part pulls on the solder.","The difference is 18 − 6.7 = 11.3 millionths for each degree. Over 30 mm and 100 °C this is 11.3 × 10⁻⁶ × 30 mm × 100 = 0.0339 mm, or 33.9 µm. The board alone grows by 54.0 µm and the part by 20.1 µm.\nThe center of the part stays in place, so the joints at each end take up half of this, about 17 µm. They must do so each time the assembly heats and cools, until they crack.\nWhat helps? A part of half the length has half the difference. A board material that grows by only 12 millionths would leave 15.9 µm.\nThe values 6.7 and 18 come from one supplier of ceramic packages, the housings of chips. The board material is called FR4. For this material, the supplier advises against ceramic packages of more than 25 mm. Other ceramics and boards differ. Lesson 10-13 lists 14 to 17 millionths for FR4. Look up the values of your own materials.","TopLine · Large ceramic packages on FR4 boards (2006)","https://www.topline.tv/drawings/pdf/CBGA/Mismatch_CTE_Ceramic_Versus_FR4.pdf"],
 "reflect":["What load does the source see through a transformer?","A transformer has 480 V on its primary side and 120 V on its secondary side. Treat it as ideal, with no losses. A heater of 6 Ω is connected to the secondary side. The source feeds the primary side, so a current flows from the source. Which single resistance, connected directly to this 480 V source, would draw this same current? This is the resistance that the source sees.","Ω",96,0.01,"Find the current on each side. Then divide the primary voltage by the primary current.","The heater draws 120 / 6 = 20 A. The voltage ratio is 480 / 120 = 4, so the primary current is 20 / 4 = 5 A. The source sees 480 / 5 = 96 Ω. The short way is to multiply the load by the square of the ratio: 4² × 6 = 96 Ω.\nWhy the square? On the primary side the voltage is 4 times larger and the current 4 times smaller. So the voltage divided by the current is 4 × 4 times larger. Both sides carry the same power, 2,400 W. With the ratio alone you would get 24 Ω. If you divide by the square, you get 0.375 Ω, which is the view from the wrong side. The result is called the reflected load.","Southern Illinois University · ET 332b, Lesson 8: Ideal transformers","https://www.engr.siu.edu/staff2/spezia/Web332b/Lecture%20Notes/Lesson%208_et332b.pdf"],
 "recurse":["How many calls does one call make?","A function that calls itself is called recursive. The function f(n) returns 1 when n is 0 or 1. For a larger n it returns f(n − 1) + f(n − 2). It does not remember earlier results. A program calls f(5). How many times does f run in total? Count the first call too.","calls",15,0,"Let C(n) be the number of calls for f(n). C(0) = C(1) = 1. A larger n costs one call plus the calls of its two parts.","C(2) = 1 + 1 + 1 = 3. C(3) = 1 + 3 + 1 = 5. C(4) = 1 + 5 + 3 = 9. C(5) = 1 + 9 + 5 = 15 calls. The value that f(5) returns is 8, which is a different question.\nThe cases n = 0 and n = 1 are the base cases. They end the recursion. Without them the function would call itself until the stack is full.\nThe stack is a part of the memory. It holds one block, called a frame, for each call that is still open. Here it never holds more than 5 frames of f: f(5), f(4), f(3), f(2) and f(1). So the time grows with the 15 calls, but the memory only with the depth of 5. On a small processor with a small stack, check the depth first.","MIT 6.031 · Reading 14: Recursion","https://web.mit.edu/6.031/www/sp21/classes/14-recursion/"],
 "bounds":["Count the values at both ends","A function must accept a temperature reading from −40 to 125 °C, in whole degrees. Both ends belong to the range. It must refuse every other value. How many different readings must it accept?","readings",166,0,"Try a small case first. From 3 to 5 there are 3 values, not 2.","125 − (−40) = 165, and one more for the first value: 166 readings. The slip to 165 is common.\nIn code it shows up as a wrong condition. The test t > −40 in place of t ≥ −40 accepts only 165 values, and a trial at 20 °C would never notice. So testers pick the values at each boundary: just outside, on it and just inside. Here these are −41, −40 and −39, then 124, 125 and 126. Of these six, only the trial at −40 shows this fault.","MIT 6.031 · Reading 3: Testing","https://web.mit.edu/6.031/www/sp21/classes/03-testing/"],
 "surge":["How fast does a capacitor bank ring when it is switched on?","A capacitor bank is a group of capacitors. One of 2 Mvar is switched onto a 60 Hz bus, a conductor that many lines share. A short circuit at this bus would draw 200 MVA from the source. Mvar and MVA are both units of AC power, in millions. At the moment of switching, the bank and the inductance of the source form a resonant circuit. The voltage rings: it swings fast for a short time, at f = 60 Hz × √(short-circuit MVA / Mvar of the bank). At which frequency does it ring?","Hz",600,0.01,"Divide the two powers first. Then take the root and multiply by 60.","200 / 2 = 100, and the root is 10. The ring is at 10 × 60 = 600 Hz.\nWhy does it ring at all? The bank is empty and the bus is at its voltage. A charging current flows to bring the two together. It flows through the inductance of the source, and an inductance keeps its current going. So the current still flows when the voltages are equal, and the voltage of the bank overshoots. Without any losses it would swing up to twice the step, the gap between the two voltages at the start. Real circuits have resistance, which damps the ring.\nThe same root names the harmonic that the bank amplifies in steady operation, here the 10th. A harmonic is a current or a voltage at a multiple of 60 Hz.\nBehind the short form is f = 1 / (2π√(LC)), with the L of the source and the C of the bank. It holds for a bank that is alone on its bus. S&C Electric, a maker of switchgear, gave 300 to 800 Hz for most banks in a paper of 1995. This problem helps you to understand a recording of such a ring. It is no guide for switching.","Vishay ESTA · 3-phase capacitor banks (technical note 13201)","https://www.vishay.com/docs/13201/hvacpc-3phcapbank.pdf"],
 "inrush":["How high is the first current peak of a capacitor bank?","A three-phase capacitor bank of 2 Mvar is the only one on a three-phase bus, a conductor that many lines share. The voltage is 12.47 kV, measured between two phases. A short circuit at the bus would draw 200 MVA. Mvar and MVA are both units of AC power, in millions. The bank is empty. In the worst case the switch closes at the peak of the voltage. The first peak of the current is √2 × √(short-circuit current × rated current of the bank). The short-circuit current belongs to the 200 MVA and the rated current to the 2 Mvar. Both are RMS values, the usual effective values of AC. How high is this peak, in kA? Round to two decimal places.","kA",1.31,0.006,"For a three-phase current, multiply the voltage by √3 and divide the power by the result. Do this once for 200 MVA and once for 2 Mvar.","The voltage is in kilovolts, so take the powers in thousands. 2 Mvar are 2,000 kvar, and the rated current of the bank is 2,000 / (√3 × 12.47) = 92.6 A. 200 MVA are 200,000 kVA, and the short-circuit current is 200,000 / (√3 × 12.47) = 9,260 A. Now use the formula: √(9,260 × 92.6) = 926 A, and √2 × 926 = 1,310 A, or 1.31 kA.\nIn normal operation the peak is √2 × 92.6 = 131 A. So the first peak is 10 times the normal one. After the switching, the voltage also swings fast for a short time, at 10 × 60 Hz. It is the same 10. If you leave out the √2, you get 0.93 kA.\nThis holds for an empty bank. If the bank still holds a charge from before, the first peak can be up to twice as high. A second bank that is already on makes the peak higher, because its charge flows over without the inductance of the source. The note that is linked below has its own formula for that case.\nThe note also names a limit from the standard IEC 60871-1, 100 times the rated current. Here the peak is 14 times the rated current. This is more than the 10 above, because the rated current is an RMS value and not a peak. This course has not read that standard.","Vishay ESTA · 3-phase capacitor banks (technical note 13201)","https://www.vishay.com/docs/13201/hvacpc-3phcapbank.pdf"],
 "ultracap":["How much of an ultracapacitor’s energy can you use?","An ultracapacitor is a capacitor with a very large capacitance. A bank of them has 64 F (farads) and is charged to 125 V. A converter, the circuit that takes the energy out, works down to half of that voltage. How many kilojoules (kJ) does the bank deliver between 125 V and 62.5 V? The stored energy in joules is ½ × C × V², with the capacitance C in farads and the voltage V in volts.","kJ",375,0.01,"Work out the stored energy at 125 V and at 62.5 V. The difference comes out.","At 125 V the bank holds ½ × 64 × 125² = 500,000 J, or 500 kJ. At 62.5 V it holds ½ × 64 × 62.5² = 125 kJ. It delivers 500 − 125 = 375 kJ.\nWhy so much at only half the voltage? The voltage is squared, so half of it leaves a quarter of the energy. Three quarters come out. This is why a common working range goes from the rated voltage down to half of it. The last quarter would need a converter that works down to 0 V.\nCompare the size. One kilowatt-hour (kWh) is 3,600 kJ, so 375 kJ is 0.104 kWh. A grid battery of 200 MWh, or 200,000 kWh, holds about 2 million times as much. Losses in the bank are left out here.","Maxwell Technologies · Test procedures for ultracapacitors (2015)","https://maxwell.com/wp-content/uploads/2021/08/1007239_EN_test_procedures_technote_2.pdf"],
 "duration":["How much energy does a grid battery take for a full charge?","A grid battery is rated for a power of 50 MW and an energy of 200 MWh. Its round-trip efficiency is 82%. Of the energy that goes in, this share comes back out. How much energy must the grid put in so that 200 MWh come back out? Round to one decimal place.","MWh",243.9,0.051,"Output = input × 0.82. Solve for the input.","200 / 0.82 = 243.9 MWh. The other 43.9 MWh are lost, mostly as heat in the cells and the converters. If you multiply, you get 164 MWh, which is what 200 MWh put in would give back.\nTwo numbers describe such a plant. The power, 50 MW, says how hard it can push at one moment. The energy, 200 MWh, says for how long. Their ratio is the duration, 200 / 50 = 4 hours. A battery of 50 MW and 50 MWh pushes as hard but is empty after 1 hour.\nShort durations suit the small corrections that keep the grid steady from second to second. Long ones move energy from hours of low demand to hours of high demand.\nThe U.S. Energy Information Administration found an average round-trip efficiency of 82% for large batteries in the data of 2019.","U.S. Energy Information Administration · Round-trip efficiency of batteries and pumped storage","https://www.eia.gov/todayinenergy/detail.php?id=46756"],
 "lost":["How long is the window in which this counter loses counts?","An interrupt adds one to a counter 250 times per second. The main loop adds one to the same counter 20 times per second. For this it reads the counter, adds one and writes the result back. If an interrupt comes between the read and the write, its count is lost. The interrupt does not run in step with the main loop. Over many hours the counter loses 108 counts per hour on average. How many µs pass between the read and the write in the main loop?","µs",6,0.02,"First find what share of the interrupts is lost.","In one hour 250 × 3,600 = 900,000 interrupts come. 108 of them are lost, a share of 108 / 900,000 = 0.00012. So the main loop is between its read and its write for 0.012% of the time, or 120 µs in each second. It makes 20 updates per second, so one takes 120 / 20 = 6 µs.\nIf you get 120, you left out the 20 updates per second.","Linux kernel · Unreliable guide to locking, the problem with concurrency","https://docs.kernel.org/kernel-hacking/locking.html"],
 "cpk":["How far can this process still drift?","A 5 V module must give 4.75 V to 5.25 V. Many modules have an average of 5.06 V and a standard deviation of 0.04 V. Cpk is the distance from the average to the nearer limit, divided by three standard deviations. The customer asks for a Cpk of at least 1.33, so 4 standard deviations must fit into this distance. The standard deviation does not change. By how many volts can the average still rise?","V",0.03,0.0005,"How many volts are 4 standard deviations?","4 × 0.04 = 0.16 V must stay free below the upper limit. So the average can rise to 5.25 − 0.16 = 5.09 V. That is 0.03 V above 5.06 V.\nIf you get 0.19, you found the whole distance to the limit. If you get 0.07, you left room for only 3 standard deviations.","NIST · What is process capability?","https://www.itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm"],
 "wetoil":["The oil cools down. At which temperature is it 30% full of water?","The oil in a transformer always holds a little water. New oil can hold at most S parts per million (ppm), with log10 S = 7.09 − 1,567 / T. T is the temperature in kelvin, which is the temperature in °C plus 273.15. A sample holds 20 ppm. A guide says that the water in the oil should stay below 30% of S. The oil cools down, and all its water stays in it. At which temperature does it reach this limit? Round to one decimal place.","°C",24.4,0.09,"Find S first. The 20 ppm are 30% of it. Then solve the formula for T.","S = 20 / 0.30 = 66.7 ppm, and log10 66.7 = 1.824. So 1,567 / T = 7.09 − 1.824 = 5.266, and T = 297.57 K. That is 297.57 − 273.15 = 24.4 °C.\nWarm oil can hold much more water. At 60 °C it can hold 243 ppm, and the same 20 ppm fill it to 8%. So a report on the water needs the temperature of the oil. If you take 30% of 20 ppm instead, you get −25 °C and feel safe when you are not.\nThe formula is for new oil. Two other published formulas give 24.2 °C and 26.6 °C for this sample. So nobody knows this temperature to a tenth of a degree. The decimal place only checks your arithmetic. Old oil with much acid can hold more. In a real transformer the paper also takes some water back when the oil cools, but this is slow. Lesson 27-40 shows more. The limit of 30% comes from a guide of the U.S. Bureau of Reclamation. These numbers are no plan for work on a transformer.","Transformers Magazine · Estimation of water content in oil-impregnated cellulose materials","https://hrcak.srce.hr/file/297905"],
 "gases":["What does the gas in transformer oil say?","Many large transformers are filled with oil, and their windings are wrapped in paper. Heat or sparks inside them break down a little oil or paper. Slow aging does this too. This makes gases, and they dissolve in the oil. A laboratory measures them in parts per million (ppm). Today’s sample shows hydrogen 150, methane 130, acetylene 2, ethylene 60, ethane 70, carbon monoxide 400 and carbon dioxide 3,000. All of these can burn except carbon dioxide. The sample of 30 days ago had 662 ppm of gases that can burn, and the transformer was in use every day since. How fast does the total of the gases that can burn grow? Round to one decimal place.","ppm per day",5,0.051,"Add six gases, not seven. Then divide the growth by the days.","150 + 130 + 2 + 60 + 70 + 400 = 812 ppm. Carbon dioxide does not burn, so it stays out. The growth is 812 − 662 = 150 ppm in 30 days, or 5.0 ppm per day. With carbon dioxide you would get 105 ppm per day and a false alarm.\nWhat do the numbers mean? A guide of the U.S. Bureau of Reclamation prints a table with four levels, called conditions. Condition 1 is the lowest. A total from 721 to 1,920 ppm is Condition 2, more gas than normal. The 812 ppm of this sample fall into it.\nSome gas is normal. The guide says that aging makes mostly hydrogen and carbon monoxide, with some methane. Here these three are 680 of the 812 ppm.\nIf the total grows by more than 30 ppm per day, the guide calls the fault active. Here it grows by 5.0. The guide also says that a sudden rise matters more than the amount, and that no decision should rest on one sample. It watches acetylene by itself. More than a few ppm of this gas point to an arc, a current that jumps through a gap.\nThe table comes from the 1991 edition of the standard IEEE C57.104, as the guide of the year 2000 prints it. The guide itself calls the limits extremely conservative, which means that they warn early. The edition of 2019 works in another way. A thesis from the University of Strathclyde (2024) reports that this edition keeps the total only in an annex with historical material. This course has not read the standard.\nSo the table helps to read an old report. It does not judge a transformer today. These numbers are no plan for work on a transformer.","U.S. Bureau of Reclamation · FIST 3-30, Transformer maintenance (2000)","https://www.usbr.gov/power/data/fist/fist3_30/fist3_30.pdf"],
 "xsync":["Two tests that give the reactance of a generator","A three-phase generator runs at its rated speed in a test. First its terminals are left open. A field current of 2.0 A, the direct current that makes the rotor a magnet, gives 480 V between two terminals. Then the three terminals are shorted together. With the same field current, 55 A flow through each terminal. The synchronous reactance is the voltage of one phase in the open test divided by the current in the shorted test. The winding is connected in a star, also called a wye: one end of each phase goes to a terminal, and the other ends meet in one point. What is the reactance of one phase? Ignore the resistance. Round to two decimal places.","Ω",5.04,0.006,"The voltage of one phase is the voltage between two terminals divided by √3.","One phase has 480 / √3 = 277.1 V. The reactance is 277.1 / 55 = 5.04 Ω. With the full 480 V you would get 8.73 Ω, too large by √3.\nWhy does this work? With open terminals no current flows, so the meter reads the voltage that the field induces. With shorted terminals this same voltage drives a current through the generator’s own reactance and nothing else. The ratio is that reactance.\nThe value is not fixed. At a high field current the iron saturates. This means that it can hardly get more magnetic. Then the open voltage no longer rises in step with the field current, and the ratio falls. So a test report names the field current.\nThe value is also for steady running only. Right after a sudden short circuit the generator shows a much smaller reactance, and the current is much higher. Lesson 27-4 calls it the subtransient value. So this result does not tell how large a fault current gets.\nBoth tests belong to a laboratory or a commissioning team with its own procedures. This problem only reads their result.","Texas A&M University · ECEN 460, Laboratory 3","https://birchfield.engr.tamu.edu/wp-content/uploads/sites/256/2024/01/ECEN-460-Lab-3-Assignment.pdf"],
 "taps":["How many steps does the regulator take?","A feeder is a power line to many customers. A voltage regulator on it can raise or lower the voltage by up to 10%, in 16 equal steps each way. Its control sees the voltage scaled down, so that 120 V stand for the normal voltage. On this scale one step is 0.75 V. The control is set to 122.0 V with a bandwidth of 2.0 V, so it accepts 121.0 to 123.0 V. The regulator is in its middle position and the control measures 117.0 V. It steps up until the voltage is inside the band. How many steps does it take?","steps",6,0,"How many volts are missing up to the lower edge of the band? A step cannot be split.","The lower edge is 121.0 V, so 4.0 V are missing. 4.0 / 0.75 = 5.33. Five steps give 120.75 V, which is not enough. The 6th step gives 121.5 V. That is inside the band, and this control stops. It does not go on to the middle at 122.0 V, which would take a 7th step. Some controls have another mode that aims at the middle, so a study must name the mode.\nThe size of a step follows from the range: 10% in 16 steps is 0.625% each, and 0.625% of 120 V is 0.75 V.\nWhy must the band be wider than one step? A step could jump across a narrower band. Then the regulator would step up and down without end. The control also waits for a set time before it steps, so that it ignores a short dip.","GE Vernova · UVR-1 voltage regulator control, operation manual","https://www.gevernova.com/grid-solutions/products/manuals/volt_reg/UVR-1_Operation_Manual.pdf"],
 "tdd":["How distorted is the current of a plant?","The current of a plant is not a clean 60 Hz wave. It also contains harmonics, currents at multiples of 60 Hz. The 5th harmonic, at 5 times 60 Hz, has 24 A. The 7th has 16 A, the 11th has 10 A and the 13th has 6 A. They are measured where the plant meets the grid of its power company. The largest demand current of the plant is 400 A. This is the 60 Hz part of the current alone, as an average over 15 or 30 minutes. The total demand distortion (TDD) is the root of the sum of the squares of the harmonic currents, as a percentage of this demand current. What is the TDD? Round to one decimal place.","%",7.8,0.051,"Square the four currents, add them and take the root. Divide by 400 A, not by the current of the moment.","24² + 16² + 10² + 6² = 576 + 256 + 100 + 36 = 968. The root is 31.1 A, and 31.1 / 400 = 7.8%.\nNow the limit. It depends on the ratio of the short-circuit current to the demand current. A short circuit at this point would draw 12,000 A, which is 30 times the demand current. For a ratio from 20 to 50 and a grid voltage of up to 69 kV, a table from the 1992 edition of the standard IEEE 519 allows a TDD of 8.0%. So the plant passes, with little room.\nBelow a ratio of 20 the table allows 5.0%. Why stricter? A low ratio means a weak connection. There the same current distorts the voltage more. Equipment that generates power gets the 5.0% at any ratio.\nEach harmonic also has its own limit, again as a percentage of the demand current. Here it is 7.0% below the 11th and 3.5% for the 11th and the 13th. The four values of 6.0%, 4.0%, 2.5% and 1.5% pass.\nWhy divide by the demand current? On a quiet night the plant may draw 200 A with the same harmonics. A meter then shows a distortion of 15.6%, but the limit is not about this number. A short peak, such as the start of a motor, does not count either.\nThe table is quoted from a free presentation given to a section of the IEEE. The standard has newer editions with their own limits. This course has not read them.","IEEE IAS Atlanta Section · Application of IEEE Std 519-1992 harmonic limits (2007)","https://ewh.ieee.org/r3/atlanta/ias/IEEE_519.pdf"],
 "tiers":["Three relays in a row","An overcurrent relay makes a large switch open when a fault, such as a short circuit, makes the current too high. This is called a trip. Three relays A, B and C protect one power line. A is nearest to the load and C nearest to the source. Each trips after t = dial × (19.61 / (M² − 1) + 0.491) seconds. M is the fault current divided by the pickup current of that relay. Above its pickup current a relay starts to time, and a larger dial makes it slower. The settings are pickup 200 A and dial 1.0 for A, 400 A and 1.1 for B, and 800 A and 1.2 for C. The largest fault current that A and B both see is 3,000 A. The largest that B and C both see is 6,000 A. How much later does B trip than A at 3,000 A, and C than B at 6,000 A? Give the smaller of the two gaps. Round to two decimal places.","s",0.35,0.006,"Find M for each relay first. Then you need four trip times: A and B at 3,000 A, then B and C at 6,000 A.","Start with 3,000 A. Relay A has M = 3,000 / 200 = 15, so M² − 1 = 224. It trips in 19.61 / 224 + 0.491 = 0.579 s. Relay B has M = 3,000 / 400 = 7.5, so M² − 1 = 55.25. It trips in 1.1 × (19.61 / 55.25 + 0.491) = 1.1 × 0.846 = 0.931 s. The gap is 0.35 s.\nNow take 6,000 A. Relay B has M = 15, as A had before, and trips in 1.1 × 0.579 = 0.636 s. Relay C has M = 7.5, as B had before, and trips in 1.2 × 0.846 = 1.015 s. The gap is 0.38 s. The smaller one is 0.35 s.\nLesson 27-7 gives about 0.25 to 0.40 s as the wait between two relays. Both gaps are above the lower end. A study that asks for 0.40 s would refuse both.\nWhy does each pair have its own current? A fault between B and C never flows through A. If you compare B at 6,000 A with A at 3,000 A, you mix two different faults and get 0.06 s. All three relays have the same type of curve here, and the gap grows when the current falls. So the largest current is the one to check.\nThe third relay has a price. Take a fault of 3,000 A right behind A, on the side of the load, and let both A and B fail. C has M = 3,000 / 800 = 3.75, so M² − 1 = 13.06. It then needs 1.2 × (19.61 / 13.06 + 0.491) = 2.39 s. For a smaller fault farther out C needs even longer, and below 800 A it never trips. Every level that you add makes the top relay slower.\nThe curve is the type called very inverse in the standard IEEE C37.112, with the constants as a relay maker prints them.","Schweitzer Engineering Laboratories · Adaptive inverse-time elements (2014)","https://selinc.com/api/download/102555/"],
 "uncert":["An uncertainty budget for a calibration","A voltmeter is calibrated: its readings are compared with a reference, a device whose voltage is known more exactly. Three things limit the result. The certificate of the reference states ±0.10 mV with a coverage factor of 2. This means that the ±0.10 mV are 2 standard deviations, the usual measure of scatter. Since then the reference may have drifted by up to ±0.12 mV, and every value in between is equally likely. The average of the readings has a standard deviation of 0.05 mV. What is the total uncertainty of the calibration, again with a coverage factor of 2? Round to two decimal places.","mV",0.2,0.006,"Bring all three to a standard deviation first. Divide the certificate value by 2 and the drift limit by √3. Then add the squares and take the root. The coverage factor comes last.","A budget lists each source as a standard uncertainty, which is a standard deviation. The certificate gives 0.10 / 2 = 0.050 mV. If every value between minus and plus the limit is equally likely, the standard deviation is the limit divided by √3. So the drift gives 0.12 / √3 = 0.069 mV. For the average of the readings it is already given, 0.050 mV.\nSources that do not depend on each other add as squares: √(0.050² + 0.069² + 0.050²) = 0.099 mV. Times the coverage factor 2 this is 0.20 mV. It is called the expanded uncertainty.\nThe calibration then states two numbers. The first is the error of the meter, which means how far it is off. The second is the ±0.20 mV around this error, with a level of confidence of about 95%. The error is the result of the calibration. It is not a source in the budget.\nIf you add the three raw numbers, you get 0.27 mV. That mixes three different kinds of value. If you forget the factor at the end, you get 0.10 mV.\nThe budget also shows where money helps. The drift is the largest part. Half the drift would give 0.16 mV. Half the scatter would give 0.18 mV.","NIST · Uncertainty of measurement results, Type B evaluation","https://physics.nist.gov/cuu/Uncertainty/typeb.html"],
 "modes":["How many wave patterns fit into the waveguide?","A waveguide is a metal pipe that carries radio waves. This one is filled with air and has a rectangular opening, 22.86 mm wide and 10.16 mm high. A wave can travel along it in several patterns, called modes. Each pattern has two whole numbers m and n. They count the half waves across the width a and across the height b. A pattern travels only above its cutoff frequency f = (c / 2) × √((m/a)² + (n/b)²), with c = 3 × 10⁸ m/s and with a and b in meters. There are two families of patterns, named TE and TM. A TE pattern needs at least one of m and n above zero. A TM pattern needs both above zero. Count each family by itself. How many patterns can travel at 15 GHz?","patterns",3,0,"Work out the cutoff for (1,0), (2,0), (0,1) and (1,1). Which are below 15 GHz?","(1,0): 3 × 10⁸ / (2 × 0.02286) = 6.56 GHz. (2,0): twice that, 13.12 GHz. (0,1): 3 × 10⁸ / (2 × 0.01016) = 14.76 GHz. (1,1): √(6.56² + 14.76²) = 16.16 GHz. All patterns with larger numbers start above 15 GHz too. So three patterns travel at 15 GHz: TE10, TE20 and TE01. The two digits are m and n. The pattern (1,1) exists in both families, but it starts only at 16.16 GHz.\nWhy does it matter? Each pattern travels at its own speed, so a signal that is spread over several patterns smears. Between 6.56 and 13.12 GHz only TE10 travels. Use this range when one pattern is wanted, but stay away from both ends. If you count only patterns with n = 0, you miss TE01 and get 2.","Ellingson · Electromagnetics II, section 6.10","https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electro-Optics/Book%3A_Electromagnetics_II_(Ellingson)/06%3A_Waveguides/6.10%3A_Rectangular_Waveguide-_Propagation_Characteristics"],
 "stacked":["Where did the fault happen?","A fault is an error that the processor itself detects, such as a read from an address where no memory is. A Cortex-M is a small Arm processor. After a fault, one without a floating-point unit stores eight values of 4 bytes each on the stack, a part of the memory. They come from its registers, the small stores inside it. Then it starts a handler, a function that deals with the fault. The order from the lowest address up is r0, r1, r2, r3, r12, LR, PC and xPSR. The stack pointer points to the stored r0. The stored PC is the address of the instruction that was running. How many bytes above the stack pointer does the handler find the stored PC?","bytes",24,0,"Count the values that lie below the PC. Each takes 4 bytes.","Six values lie below it: r0, r1, r2, r3, r12 and LR. 6 × 4 = 24 bytes. The whole block has 8 × 4 = 32 bytes. A fault handler reads this stored PC first, because it leads to the instruction that failed.\nThe value at 20 bytes is LR, the return address of the last function call. It says who called, not where the fault happened. One case is the other way around. If the program calls a function at a bad address, the stored PC is that bad address. Then LR leads back to the call.\nSome faults on a write to memory are reported a little late. Then the stored PC lies a few instructions further on. On most of these processors a set of fault registers gives the cause.\nThe processor has two stack pointers. At the start of the handler, the register LR holds a new value, not the one at 20 bytes. Bit 2 of this new value says which stack pointer was in use.\nA fault whose own handler is not turned on becomes a hard fault, the general one. The small Cortex-M0 has only the hard fault. A handler can copy these values to a memory that survives a restart, so that you can study the fault later.","Interrupt by Memfault · How to debug a HardFault on an ARM Cortex-M MCU","https://interrupt.nordicsemi.com/blog/cortex-m-hardfault-debug"],
 "encode":["Two requests at once at a priority encoder","An encoder has eight input lines with the numbers 0 to 7. It turns the one active line into its number, written with 3 bits. A priority encoder also has an answer when two lines are active: the higher number wins. The chip 74HC148 works with low levels. An input is active when it is low, and the outputs show the winning number with every bit inverted. Inputs 2 and 5 are low, all others are high, and the chip is enabled, or turned on. Read the outputs A2 A1 A0 as a binary number, with a high level as 1 and A2 as the top bit. Which decimal number is that?","decimal",2,0,"Which input wins? Write its number in binary and invert each bit.","Input 5 wins over input 2. 5 is 101 in binary. Inverted this is 010. The outputs are low, high and low, and you read 2. A quick check: with all three bits inverted the reading is 7 minus the number, 7 − 5 = 2. If you forget the inversion, you take the reading 2 for input 2 and serve the wrong device.\nInput 2 is not lost. When input 5 goes high again, the outputs change to 101 for input 2. Two more outputs help. GS goes low when any input is active. So it tells input 0 apart from no input at all, which give the same three bits. EO feeds the enable input of a next chip, so several chips can work as one larger encoder.","Texas Instruments · SN74HC148 data sheet, function table","https://www.ti.com/lit/ds/symlink/sn74hc148.pdf"],
 "flags":["Four flags after one addition","An arithmetic logic unit (ALU) is the block of a processor that adds, subtracts, compares and combines bits. Next to the result it sets four flags. N is 1 if the top bit of the result is 1. Z is 1 if the result is zero. C is 1 if the addition carries out of the top bit. V is 1 if the result is wrong for signed numbers, which reach from −128 to 127 with 8 bits. An 8-bit ALU adds 0x70 and 0x50. The 0x marks a hexadecimal number, with base 16. Write the flags in the order N Z C V as a binary number. Which decimal number is that?","decimal",9,0,"0x70 is 112 and 0x50 is 80. What is the sum as an unsigned number, from 0 to 255, and what as a signed 8-bit number?","112 + 80 = 192, which is 0xC0 or 1100 0000. The top bit is 1, so N = 1. The result is not zero, so Z = 0. 192 fits into 8 bits, so nothing carries out and C = 0. As signed numbers both inputs are positive. But in a signed number the top bit counts as −128, so 1100 0000 is −64. Two positive numbers gave a negative one, so V = 1. The flags are 1001, which is 9.\nWhy two flags for an overflow? For unsigned numbers only C counts, and the result 192 is right. For signed numbers only V counts, and the result is wrong, because +192 does not fit between −128 and 127. The processor does not know which kind you meant. It sets both flags, and the next instruction of the program picks the one to test.\nAfter a subtraction the meaning of C depends on the processor. On Arm, C = 1 then means that nothing was borrowed. Lesson 32-3 builds the adder behind this.","University of Massachusetts Amherst · CMPSCI 201, Lecture 5: Status flags","https://people.cs.umass.edu/~verts/cmpsci201/spr_2004/Lecture_05_2004-02-06_The_ARM_flags_conditional_execution.pdf"],
 "fmax":["What the timing report says about the clock","An FPGA is a chip whose logic you define yourself. A software tool places the design on the chip and routes it, which means that it chooses the wires. Then it writes a timing report. For a clock it shows the worst negative slack (WNS). Slack is the time by which a signal arrives before it is needed. A negative value means that the slowest path arrives too late. A design was built for a clock period of 8.000 ns. The report shows WNS = −0.450 ns. On this slowest path the signal has one full clock period to arrive. The report shows no other kind of timing error. What is the highest clock frequency at which this routed design works? Round to one decimal place.","MHz",118.3,0.051,"The slowest path needs the period minus the slack. Mind the sign of the slack.","The slowest path needs 8.000 − (−0.450) = 8.450 ns. A period of 1 ns belongs to 1,000 MHz, so the frequency is 1,000 / 8.450 = 118.3 MHz. The design was meant for 1,000 / 8.000 = 125 MHz and misses it. If you take the sign the wrong way, you get 132.5 MHz and trust a design that fails.\nA slower clock helps only against data that comes too late. Data that changes too early is a hold violation, and it stays at every frequency. Lesson 32-8 shows this.\nWith a slack of +0.450 ns the same formula does give 132.5 MHz. Even then, build the design again for the faster clock before you trust the number. The tool stops improving a path once it is fast enough, and other paths may be tuned to the old period. The number belongs to this one routed result. Another run of the tool gives another slack.","AMD · UG1388, Assessing the maximum frequency of the design","https://docs.amd.com/r/en-US/ug1388-acap-system-integration-validation-methodology/Assessing-the-Maximum-Frequency-of-the-Design"],
 "derate":["A path that passes on the bench and fails in the field","A logic gate is a small circuit that combines bits. A data sheet gives its longest delay at a supply of 4.5 V: 18 ns at 25 °C, and 23 ns over the range from −40 to 85 °C. A signal passes through four such gates in a row. It has 85 ns at most to get through. By how many nanoseconds can it be too late over the full temperature range?","ns",7,0,"Use the value for the full range, not the one for 25 °C.","Four gates take up to 4 × 23 = 92 ns over the full range. The limit is 85 ns, so the path is 7 ns too slow.\nAt 25 °C the same path takes at most 4 × 18 = 72 ns and has 13 ns to spare. So a trial on the bench at room temperature passes, and the product can still fail outdoors. The data sheet has one column for 25 °C and one for the full range. From one to the other the delay grows by a factor of 23 / 18 = 1.28, or 28%. The military version of the same gate, for −55 to 125 °C, lists 27 ns. Check the timing with the column for the range in which the product must work.\nThe supply voltage counts as well. At 2 V this gate is listed with 90 ns at 25 °C, five times the value at 4.5 V. The load counts too. This is the capacitance that the output must charge, in picofarads (pF). The sheet gives its values for up to 50 pF at the output.","Texas Instruments · SN74HC00 data sheet, switching characteristics","https://www.ti.com/lit/ds/symlink/sn74hc00.pdf"],
 "shake":["What a handshake between two clocks costs","Two parts of a chip run on different clocks, part A at 100 MHz and part B at 40 MHz. A passes one data word, a group of bits, to B with a handshake of four steps. A raises a request line from 0 to 1. B sees it and raises an acknowledge line. A sees that and lowers the request. B sees that and lowers the acknowledge. Each time a line crosses to the other part, it passes through two flip-flops there. A flip-flop is a one-bit memory that takes in a new value once per clock period. Count 2 clock periods of the receiving part for each crossing. The handshake is complete when A sees that the acknowledge is low again. How long does it take?","ns",140,0.01,"Two crossings go into B and two go into A. The periods are 25 ns and 10 ns.","A period of B is 1 / 40 MHz = 25 ns, and a period of A is 10 ns. The request crosses to B twice, up and down: 2 × 2 × 25 = 100 ns. The acknowledge crosses to A twice: 2 × 2 × 10 = 40 ns. Together 140 ns. So A can pass about 7 million words per second, though its own clock runs at 100 MHz. The slow clock sets most of the cost.\nWhy two flip-flops? A line from another clock can change at any moment. The first flip-flop may hang between 0 and 1 for a moment, and the second gives it one period to settle. Lesson 9-10 shows this.\nThe word itself does not pass through the two flip-flops. A holds it still until the acknowledge arrives, so B never reads a mix of old and new bits.\nThe handshake buys safety with time. It suits data that changes rarely, such as a setting. For a steady stream, use an asynchronous FIFO. This is a memory that one clock writes and the other reads. A real handshake can take a few periods more, for the logic between the steps.","University of Washington · EE/CSE 371, Lecture 13: Clock domain crossing","https://courses.cs.washington.edu/courses/cse371/25sp/lectures/13/EECSE371-Sp25-13-CDC.pdf"]
};
const evidenceLabels={P:"Course practice",D:"Starter only",L:"Related material",G:"Gap"};
const examText=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const examExternal=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+examText(url)+'">'+examText(text)+'&nbsp;↗</a>';
function starterProblem(id){
 const [title,question,unit,,,hint,solution,label,url]=examProblems[id];
 return '<details class="starter24"><summary>Try it · '+examText(title)+'</summary><p>'+examText(question)+'</p>'+
 '<form data-exercise="'+id+'"><label><span>Answer ('+examText(unit)+')</span><input type="text" inputmode="text" autocomplete="off" maxlength="32" placeholder="Number only"></label>'+
 '<button type="submit" class="eprimary">Check</button><output aria-live="polite"></output></form>'+
 '<details><summary>Hint</summary><p>'+examText(hint)+'</p></details>'+
 '<details><summary>Worked solution</summary><p>'+examText(solution).replaceAll('\n','</p><p>')+'</p>'+examExternal(url,label)+'</details></details>';
}
function starterResult(id,entry){
 const [,,,answer,tolerance]=examProblems[id];
 // As in the lesson boxes, "$35,640" means 35640.
 const raw=entry.trim().replace(/^\$\s*/,"").replace(/^−/,"-").replace(/^([-+]?)([1-9]\d{0,2}(?:,\d{3})+)(?![\d,])/,(all,sign,digits)=>sign+digits.replace(/,/g,""));
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)||!Number.isFinite(Number(raw)))return ["empty","Enter a number in the unit shown."];
 if(Math.abs(Number(raw)-answer)>tolerance+1e-12)return ["retry","Try again. Check the units or open the hint."];
 return ["pass","Correct. Open the worked solution to check your method."];
}
host.addEventListener("submit",event=>{
 const form=event.target;
 if(!form.matches("form[data-exercise]"))return;
 event.preventDefault();
 const [result,message]=starterResult(form.dataset.exercise,form.querySelector("input").value);
 const output=form.querySelector("output");
 output.dataset.result=result;
 output.textContent=message;
});
function extraFE(i){
 const ids=new Set(examTargets.fe.groups[i][2].flatMap(row=>row.slice(4)).filter(Boolean));
 return ids.size?'<section class="extra24"><h3>More practice</h3>'+Array.from(ids,starterProblem).join("")+'</section>':"";
}
function examEvidence(key){
 if(/^f\d+$/.test(key))return '<a href="#study/fe/'+key.slice(1)+'">FE '+key.slice(1)+' · '+feTopics17[Number(key.slice(1))-1][0]+'</a>';
 if(Object.hasOwn(units,key))return '<a href="#study/sample/'+key+'">Guided lab · '+unitName(key)+'</a>';
 return chapter(key);
}
function examRow(group,row,index){
 const [skill,kind,next,links,...drills]=row;
 const code=(group+1)+String.fromCharCode(65+index);
 return '<li data-kind="'+kind+'" data-code="'+code+'"><div class="status24"><span>'+code+'</span>'+evidenceLabels[kind]+'</div>'+
 '<div><h3>'+examText(skill)+'</h3><p>'+examText(next)+'</p>'+links.map(examEvidence).join("")+drills.filter(Boolean).map(starterProblem).join("")+'</div></li>';
}
function examList(){
 const key=state.exam,spec=examTargets[key],all=spec.groups.flatMap(g=>g[2]);
 const counts=Object.entries(evidenceLabels).map(([k,v])=>'<span><b>'+all.filter(row=>row[1]===k).length+'</b> '+(k==="G"?"Gaps":v)+'</span>').join("");
 const coverage=spec.groups.map(([area,range,rows],i)=>{
 const gap=rows.filter(row=>row[1]==="G").length;
 return '<details class="area24"'+(i===0?" open":"")+'><summary><b>'+(i+1)+'. '+examText(area)+'</b><span>'+range+' questions'+(gap?' · '+gap+(gap===1?' gap':' gaps'):'')+'</span></summary>'+
 '<ul>'+rows.map((r,j)=>examRow(i,r,j)).join("")+'</ul></details>';
 }).join("");
 const codes=key!=="power"?"":'<details class="sources24"><summary>Power exam code editions · 6 references</summary>'+
 '<p>Practice finding the relevant chapter in the edition specified for your exam. The grid lessons do not cover all six books. Check the rules adopted for the project separately when working in the field.</p>'+
 '<ul><li>NFPA 70 (2020) · installations</li><li>NFPA 70E (2021) · electrical workplace safety</li><li>ANSI C2 (2017) · National Electrical Safety Code</li>'+
 '<li>NFPA 497 (2021) · flammable gases, vapors and liquids</li><li>NFPA 499 (2021) · combustible dusts</li><li>NFPA 30B (2023) · aerosol products</li></ul>'+
 '<p>For example, where would you start a lookup on combustible dust classification? Use NFPA 499. NFPA 497 addresses a different group of hazards. See '+examExternal(spec.url+"#page=3","NCEES exam references, page 3")+'.</p></details>';
 return '<section class="exam24">'+crumb("Exam prep","Course coverage")+
 '<h1>FE and PE study map</h1><nav aria-label="Choose an exam">'+Object.entries(examTargets).map(([id,item])=>'<a href="#study/exams/'+id+'" '+(id===key?'aria-current="page"':'')+'>'+examText(id==="fe"?"FE":"PE "+item.short)+'</a>').join("")+'</nav>'+
 '<h2>'+examText(spec.name)+'</h2><p class="spec24">'+spec.questions+' questions · Effective '+spec.effective+' · '+examExternal(spec.url,"NCEES specification")+'</p>'+
 '<p>'+examText(spec.advice)+'</p><div class="counts24">'+counts+'</div>'+
 '<details class="sources24"><summary>How to read the '+all.length+' objectives</summary>'+
 '<p>Each number and letter follows the linked specification. The question range applies to the whole numbered area. These are our study notes. The counts describe coverage, never a pass probability.</p>'+
 '<p><b>Course practice</b> has a problem, prediction or quick check with feedback on at least one part of the objective. It is in the linked lesson or below the links. <b>Starter only</b> offers an introductory problem here. <b>Related material</b> gives context where we found no matching practice. <b>Gap</b> means we found no focused lesson or exercise.</p>'+
 '<p>One exercise can serve multiple objectives and a check can cover only part of a topic. The problem filter shows each exercise here once. Try each problem before opening its solution. These optional drills are unscored and reset when you leave.</p>'+
 '<p>Reviewed '+examChecked+'. '+(Date.now()-Date.parse(examChecked)>90*864e5?"This review is over 90 days old. ":"")+'Confirm your exam date and edition on the '+examExternal(key==="fe"?"https://ncees.org/exams/fe-exam/":"https://ncees.org/exams/pe-exam/electrical-and-computer/","official exam page")+'.</p></details>'+codes+
 '<div class="view24"><label><span>Show</span><select id="coverage24"><option value="all">All objectives</option><option value="G">Gaps only</option><option value="L">Related material only</option><option value="D">Starter only</option><option value="P">Course practice</option><option value="drill">Try a problem</option></select></label>'+
 '<span role="status" id="count24">'+all.length+' objectives</span></div>'+coverage+
 '<div class="erow">'+go("fe","FE exam")+go("ref","Quick reference")+'</div>'+handbookLinks()+'</section>';
}
function filterExam(value){
 const drills=new Set();
 let count=0;
 for(const group of host.querySelectorAll(".area24")){
 const rows=Array.from(group.querySelectorAll("li[data-kind]"));
 let present=false;
 for(const row of rows){
 const ids=Array.from(row.querySelectorAll("[data-exercise]"),form=>form.dataset.exercise);
 row.hidden=value==="drill"?ids.every(id=>drills.has(id)):value!=="all"&&row.dataset.kind!==value;
 ids.forEach(id=>drills.add(id));
 if(!row.hidden){count++;present=true}
 }
 group.hidden=!present;
 group.open=present&&(value!=="all"||count===rows.length);
 }
 q("#count24").textContent=(value==="drill"?drills.size:count)+(value==="drill"?" distinct problems":count===1?" objective":" objectives");
}

function handbookLinks(){
 const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'<span aria-hidden="true"> ↗</span></a>';
 return '<nav class="exam-resources" aria-label="NCEES exam resources">'+
 link("https://help.ncees.org/article/87-ncees-exam-reference-handbooks","FE &amp; PE reference handbooks")+
 link("https://account.ncees.org/reference-handbooks/","Download via MyNCEES")+(state.page==="exams"?"":'<a href="#study/exams/fe">FE &amp; PE study map</a>')+'</nav>';
}
function handbookGuide(){
 return '<p class="exam-guide">Sign in to MyNCEES for a free copy. For FE Electrical and Computer, choose the <strong>FE Reference Handbook</strong>. For PE, select your exam and check the <a href="https://ncees.org/exams/pe-exam/electrical-and-computer/" target="_blank" rel="noopener noreferrer">PE Electrical and Computer specifications</a> for the applicable codes and standards.</p>';
}
function fe17(){
 const i=state.fid,topic=feTopics17[i], [title17,count,objectives,prompt,opts,ok,solution,transfer,lab]=topic;
 const attempts=state.fans,attempt=attempts[i],attempted=attempt>=0,correct=attempt===ok;
 const missed=feTopics17.map((t,n)=>attempts[n]>=0&&attempts[n]!==t[5]?n:-1).filter(n=>n>=0),seen=attempts.filter(v=>v>=0).length;
 const review=missed.find(n=>n!==i);
 const after=feTopics17.map((_,n)=>(i+n+1)%feTopics17.length).find(n=>n!==i&&attempts[n]===-1);
 const recheck=Date.now()-Date.parse(feSpec17.verifiedISO)>90*864e5;
 const nav=feGroups17.map(([name,a,b],g)=>'<details name="fe-groups" '+(g===feGroup17(i)?"open":"")+'><summary>'+name+'<span>'+String(a+1).padStart(2,"0")+'–'+String(b).padStart(2,"0")+'</span></summary>'+feTopics17.map(([n,r],j)=>j<a||j>=b?"":btn("fesel-"+j,'<span>'+n+'</span><small>'+(attempts[j]===feTopics17[j][5]?'✓':attempts[j]!==-1?'Review':r)+'</small>',"topic17",'aria-label="'+n+', '+r+' questions'+(attempts[j]===-1?'':attempts[j]===feTopics17[j][5]?', check correct':', review')+'" '+(i===j?'aria-current="true"':''))).join("")+'</details>').join("");
 const opts17=opts.split("|").map((t,j)=>btn("feans-"+j,'<small>'+String.fromCharCode(65+j)+'</small><span>'+t+'</span>'+(attempted&&j===ok?"<b>✓</b>":attempt===j?"<b>×</b>":""),"ans17 "+(attempted&&j===ok?"right17":attempt===j?"wrong17":""),'aria-pressed="'+(j===attempt)+'" '+(attempted?'aria-disabled="true"':''))).join("");
 const back=lab?go(lab==="tuned"?"tuned":"lessonunit-"+lab,lab==="tuned"?"Tuned MOSFET":unitName(lab)):"";
 const details='<article class="focus17"><div class="erow eapart"><span>Topic '+(i+1)+' of '+feTopics17.length+'</span><b>'+count+' questions</b></div><h2>'+title17+'</h2><ul>'+objectives.split("|").map(t=>'<li>'+t+'</li>').join("")+'</ul><section class="quiz17"><h3>Quick check</h3><p>'+prompt+'</p><div class="answers17'+(opts.split("|").every(t=>t.length<=8)?" compact17":"")+'">'+opts17+'</div><div role="status" class="verdict17">'+(attempted?'<p><strong>'+(correct?"Correct. ":"Answer "+String.fromCharCode(ok+65)+". ")+'</strong>'+solution+'</p>':"")+'</div><div class="erow eapart">'+(attempted?btn("fetry","Try again","elink"):"")+(after!==undefined?go("fesel-"+after,"Next untried topic"):review!==undefined?go("fesel-"+review,"Review missed checks"):missed.length||!attempted?"":go("practice","Practice in a lab"))+'</div></section><div class="apply17"><h3>On the job</h3><p>'+transfer+'</p>'+back+'</div>'+studyLinks(i)+'</article>';
 const groups17='<div class="index17"><div class="erow eapart"><h2>Topics</h2><span>Questions or result</span></div>'+nav+'</div>';
 return '<div class="fecrumb17">Fundamentals of Engineering</div><div class="fetitle17"><h1>FE Electrical and Computer</h1><span>110 questions · 5 h 20 min exam time</span></div>'+handbookLinks()+
 '<details class="source17"><summary>'+(recheck?'Recheck NCEES for your date · ':'NCEES · ')+'Effective '+feSpec17.effective+' · <span style="white-space:nowrap">Checked '+feSpec17.checked+'</span></summary><p>FE stands for Fundamentals of Engineering. Use the question ranges to plan your time. Try one original check per topic, review misses, then apply the idea. These samples do not predict your exam score.</p><p>For your test date, check the <a href="https://ncees.org/exams/fe-exam/" target="_blank" rel="noopener noreferrer">NCEES exam page</a> against the <a href="https://ncees.org/wp-content/uploads/2022/09/FE-Electrical-and-Computer-CBT-specs.pdf" target="_blank" rel="noopener noreferrer">topic specification</a>. Use the version that applies on your exam date.</p>'+handbookGuide()+'</details>'+
 ''+sessions17()+'<div class="plan17"><div><label class="choose17">Choose a topic<select aria-label="Choose an FE topic" id="feJump17">'+feGroups17.map(([n,a,b])=>'<optgroup label="'+n+'">'+feTopics17.map((t,j)=>j>=a&&j<b?'<option value="'+j+'" '+(j===i?'selected':'')+'>'+(j+1)+'. '+t[0]+'</option>':"").join("")+'</optgroup>').join("")+'</select></label>'+groups17+'<div class="queue17"><span>'+seen+' of '+feTopics17.length+' checks tried</span>'+(review!==undefined?go("fesel-"+review,"Review "+missed.length+" missed"):missed.length?"<span>1 to review</span>":"")+'</div></div>'+details+'</div>';
}

// The settings of the digital oscilloscope come from assets/scope-panel.js. run7 is what a reload may lose: running or stopped, the last sweep, an open menu.
const Panel7=window.ScopePanel,bounds5=Panel7.BOUNDS;
let run7=Panel7.fresh();
const defaultState=()=>({page:"goals",exam:"fe",round:"",caseValues:caseSettings(),caseOpen:-1,quiz18:-1,legend18:false,plan18:false,tryHz:1000,pace:3,fid:0,feVersion:feSpec17.id,fans:feTopics17.map(()=>-1),axis:0,family:"silicon",filter:"",chosen:"perf",review:"",progress:{},done:[],unit:"chip",unitTab:0,from:"",returnPractice:false,byModule:0,field:1,group:0,tab:0,topic:"",mode:0,r:10,c:22,f:1000,marked:["ohm","power"],scope:defaultScope(),compact:false,entry:"",lastModule:0,range17:0});
let state=defaultState(),answer=-1,key=false,menu=false;
// The course router owns lesson URLs. The workbench owns #study/... views.
// Store progress once. The history entry contains only the view a reader left.
const storageKey='AD_course_v1.study';
const storage=window.CourseStorage;
const inReader=()=>document.body.classList.contains("reading-course");
function routeKey(s){
 if(s.page==="outline")return "module-"+s.entry.replace(".","/lesson-");
 if(s.page==="path")return "path";
 const id=({exams:s.exam,interviews:s.round,fe:s.fid+1,field:s.field+1,sample:s.unit,ref:s.topic,
 role:s.chosen,prep:s.chosen,work:s.chosen,family:s.family})[s.page];
 return "study/"+s.page+(id?"/"+id:"")+(s.page==="field"&&s.group?"/"+s.group:"");
}
function historyEntry(s){
 const slot=place18(s);
 return {goal:goal18,view:slot,under:lastPage};
}
function changeURL(change,s){
 const target="#"+routeKey(s),place=change==="push"?Router.turnPage():history.state?.place;
 try{history[change+"State"]({...historyEntry(s),place},"",target)}
 catch(_){if(location.hash!==target)location.hash=target}
}
function save(){
 if(atHome||state.page==="goals")return;
 storage.write(storageKey,JSON.stringify(snapshot18()));
 if(storage.hasFailed())q(".storage-message").hidden=false;
}
function persist(){
 save();
 if(state.page!=="goals"&&!inReader()&&location.hash==="#"+routeKey(state))changeURL("replace",state);
}
function selectReader(active){
 if(inReader()&&!active){
 Router.navGeneration++;
 Router.clearStaleTimers?.();
 WidgetFactory.destroyAll();
 Router.updateNextFab(null,null);
 document.getElementById("lesson-content").replaceChildren();
 }
 document.body.classList.toggle("reading-course",active);
 document.getElementById("sidebar").hidden=!active;
 document.getElementById("content").hidden=!active;
 q(".elayout").hidden=active;
 if(active){
 observer.disconnect();main.replaceChildren();q(".outline5").replaceChildren();
 document.getElementById("mark-complete").hidden=state.page==="path";
 }
}
function openLocation(hash){
 // Home is a view of the last activity. Visiting it must never replace that activity.
 atHome=false;
 // The page with the four goals was here once.
 if(hash==="study/goals")hash="";
 if(!hash&&goal18){
 apply18(activity18());
 render(true);
 return true;
 }
 const lesson=/^module-(\d+)\/lesson-(\d+)$/.exec(hash);
 if(hash==="path"||lesson&&CURRICULUM.getLesson(+lesson[1],+lesson[2])){
 if(lesson){
 state.entry=Number(lesson[1])+"."+Number(lesson[2]);state.lastModule=+lesson[1];
 if(state.range17!==3)state.range17=moduleRange(state.lastModule);
 }
 state.page=lesson?"outline":"path";goal18=goal18||"learn";
 mobileRail=false;manual17=false;menu=false;
 selectReader(true);chrome();save();
 document.title=label18(state)+" · EE Review";
 return false;
 }
 // A topic can have the number of one of its modules behind it: study/field/21/16.
 const match=/^study\/([a-z]+)(?:\/([a-z0-9]+)(?:\/(\d+))?)?$/.exec(hash);
 if(match){
 // An address without a career path means the whole list.
 const [,asked,id,part]=match,page=!id&&{prep:"interviews",work:"projects",courses:"learn"}[asked]||asked;
 const previous=history.state?.view;
 const saved=previous&&typeof previous==="object"&&previous.page===page?decode18(previous):null;
 let next=state;
 if(saved&&routeKey(saved)===hash){
 next=decode18({...state,...place18(saved)});
 const goal=history.state.goal;
 if(option18(goal)&&goal!==goal18){
 if(goal18)places18[goal18]=place18(activity18());
 goal18=goal;delete places18[goal18];
 }
 }else if(hash!==routeKey(state)){
 const change={page};
 if(page==="fe")Object.assign(change,{fid:Number(id||1)-1,plan18:false});
 if(page==="field")Object.assign(change,{field:Number(id)-1,group:Number(part||0)});
 if(page==="family")change.family=id;
 if(page==="ref")change.topic=id||"";
 if(page==="exams")change.exam=id;
 if(page==="interviews")change.round=id||"";
 if(["role","prep","work"].includes(page)){
 change.chosen=id;
 const r=roleFor(id);
 if(r&&!included(r,state.family))Object.assign(change,{family:"",filter:""});
 }
 if(page==="sample"||page==="lesson")Object.assign(change,{unit:id||"rc",unitTab:0,tab:0,from:"",returnPractice:false});
 next=decode18({...state,...change});
 }
 if(["goals","outline","path"].includes(next.page))next.page="learn";
 if(next.page==="search")lastPage=saved?history.state.under||"learn":state.page==="goals"?"learn":state.page;
 else lastPage=next.page;
 const origin=lastPage;apply18(next);lastPage=origin;
 goal18=goal18||defaultGoal18(state.page);
 }else if(!hash&&state.page==="goals"&&!goal18){
 // A first visit counts even when the reader leaves without choosing.
 storage.write(storageKey,JSON.stringify({...snapshot18(),goal18:"learn",page:"learn"}));
 render();return true;
 }else{
 state.page="learn";goal18=goal18||"learn";
 }
 render();save();return true;
}
function route(hash){
 routing=true;
 try{return openLocation(hash)}finally{routing=false}
}
function start(){
 const saved=storage.readObject(storageKey);
 if(saved.visit18===1)restore(saved);
 if(!goal18){
 const key=lastLesson();
 if(key){state.page="outline";state.entry=key;goal18="learn"}
 }
 // Leave the root URL intact even when migrating a pre-study lesson.
 q(".storage-message").hidden=!storage.hasFailed();
 storage.subscribe(()=>{q(".storage-message").hidden=false});
}
let routing=false,shown="",atHome=false;
// The list at the side of a lesson hands its words over to the search.
const find=words=>{navigate("search");lastFind=q(".efind input").value=words;findResults(words)};
window.EEStudy={route,start,find};
function decode18(o){
 const s=defaultState(),all=["rc",...Object.keys(units)];
 if(["goals","path","fe","scope","tuned","outline","learn","lesson","search","field","paths","role","sample","compare","practice","family","work","prep","ref","exams","interviews","projects"].includes(o.page))s.page=o.page;
 if(o.page==="courses")s.page="learn";
 if(interviewSets.some(set=>set[0]===o.round))s.round=o.round;
 if(typeof o.exam==="string"&&Object.hasOwn(examTargets,o.exam))s.exam=o.exam;
 if(Number.isInteger(o.field)&&fields[o.field])s.field=o.field;
 if(topicModules[s.field][0].includes(o.group))s.group=o.group;
 s.family="";if(roleFor(o.chosen))s.chosen=o.chosen;
 if(roleFor(o.review))s.review=o.review;
 if(typeof o.topic==="string"&&Object.hasOwn(book,o.topic))s.topic=o.topic;
 for(const [k,lo,hi] of [["axis",0,2],["tab",0,4],["unitTab",0,2],["mode",0,2],["r",1,22],["c",1,47],["f",200,2000]])if(Number.isInteger(o[k])&&o[k]>=lo&&o[k]<=hi)s[k]=o[k];
 if([0,1,2,3].includes(o.range17))s.range17=o.range17;
 if(Number.isInteger(o.tryHz)&&o.tryHz>=200&&o.tryHz<=2000&&o.tryHz%50===0)s.tryHz=o.tryHz;
 if([2,3,4,5].includes(o.pace))s.pace=o.pace;
 if(o.feVersion===feSpec17.id){
 s.caseValues=caseSettings(o.caseValues);
 if(Number.isInteger(o.caseOpen)&&feCases[o.caseOpen])s.caseOpen=o.caseOpen;
 if(Number.isInteger(o.fid)&&feTopics17[o.fid])s.fid=o.fid;
 if(Array.isArray(o.fans))s.fans=feTopics17.map((_,i)=>[0,1,2,3].includes(o.fans[i])?o.fans[i]:-1);
 }

 if(o.scope)restoreScope(s.scope,o.scope);
 if(pickRow5(o.entry))s.entry=o.entry;
 if(outline5.some(r=>r[0]===o.lastModule))s.lastModule=o.lastModule;
 s.compact=o.compact===true;
 if(o.byModule===1)s.byModule=1;
 if(Array.isArray(o.marked))s.marked=Object.keys(book).filter(k=>o.marked.includes(k));
 if(typeof o.family==="string"&&(Object.hasOwn(disciplines,o.family)||Object.hasOwn(industries,o.family))){
 s.family=o.family;
 if(typeof o.filter==="string"&&Object.hasOwn(industries[s.family]?disciplines:industries,o.filter)&&entriesOf(s.family).some(r=>included(r,o.filter)))s.filter=o.filter;
 }else if(s.page==="family")s.page="paths";
 if(all.includes(o.unit))s.unit=o.unit;
 if(s.page==="lesson")s.unit="rc";
 if(s.page==="sample"&&s.unit==="rc")s.unit="chip";
 if(roleFor(o.from)?.unit===s.unit)s.from=o.from;
 s.returnPractice=o.returnPractice===true;
 for(const k of all){
 const d=o.progress?.[k];if(!d||typeof d!=="object")continue;
 const r=starter(k);
 for(const [a,lo,hi] of [["p",-1,1],["a",-1,1],["trial",0,2],["seen",1,7]])if(Number.isInteger(d[a])&&d[a]>=lo&&d[a]<=hi)r[a]=d[a];
 for(const [a,n] of [["x",9],["y",10]]){
 const z=units[k]?.[n],val=d[a];if(!z||!Number.isFinite(val))continue;
 const t=(val-z[1])/z[3];if(val>=z[1]&&val<=z[2]&&Math.abs(t-Math.round(t))<1e-6)r[a]=val;
 }
 s.progress[k]=r;
 }
 if(Array.isArray(o.done))s.done=all.filter(k=>o.done.includes(k));
 if([-1,0,1,2].includes(o.quiz18))s.quiz18=o.quiz18;
 s.legend18=o.legend18===true;
 s.plan18=o.plan18===true;
 if(s.page==="outline"&&!pickRow5(o.entry))s.page="learn";
 if(s.page==="sample"&&!all.includes(o.unit))s.page="learn";
 if(["work","prep","role"].includes(s.page)&&!roleFor(o.chosen))s.page="paths";
 if(s.page==="field"&&!(Number.isInteger(o.field)&&fields[o.field]))s.page="learn";
 return s;
}
const options18=[
 ["learn","learn","Learn a topic","Pick a topic and see all of its lessons","learn"],
 ["jobs","jobs","Explore career paths","Browse by discipline or industry","paths"],
 ["fe","fe","Study for the FE exam","Electrical and Computer","fe"],
 ["practice","labs","Practice in a lab","Try a circuit or test a design","practice"]
];
const option18=k=>options18.find(v=>v[0]===k);
const defaultGoal18=p=>({paths:"jobs",family:"jobs",compare:"jobs",role:"jobs",prep:"jobs",work:"jobs",interviews:"jobs",projects:"jobs",exams:"fe",fe:"fe",scope:"practice",practice:"practice"})[p]||"learn";
// The areas of the site, as Home and the first page show them. Interviews and projects belong to the career paths.
const areas18=[...options18,
 ["interviews","prep","Prepare for an interview","Questions, follow-ups and model answers"],
 ["projects","work","Work on a project","One project for each career path"]
];
const areaRows=()=>areas18.map(([act,icon,n,t])=>btn(act,ico(icon)+"<span><strong>"+n+"</strong><small>"+t+"</small></span>"+ico("next"),"intent17")).join("");
let goal18="",places18={};
function place18(s){
 const {progress,done,marked,pace,fans,caseValues,tryHz,...place}=s;
 return JSON.parse(JSON.stringify(place));
}
function activity18(){
 const page=state.page==="search"?lastPage:state.page;
 return {...state,page:page==="goals"||page==="search"?"learn":page,quiz18:answer,legend18:key};
}
function snapshot18(){
 const saved=activity18();
 return {...saved,visit18:1,goal18:goal18||defaultGoal18(saved.page),places18};
}
function restore(o){
 if(!o||typeof o!=="object"||Array.isArray(o))return;
 // "Browse subjects" was a goal of its own once. Its reader goes back to the last lesson.
 const lesson=o.goal18==="courses"&&["courses","search"].includes(o.page)&&o.places18?.learn;
 if(lesson&&typeof lesson==="object")o={...o,...lesson,goal18:"learn"};
 const s=decode18(o);
 if(s.page==="search")s.page="learn";
 if(s.page==="goals"&&(o.visit18===1||option18(o.goal18)))s.page=option18(o.goal18)?.[4]||"learn";
 goal18=s.page==="goals"?"":option18(o.goal18)?.[0]||defaultGoal18(s.page);
 places18={};
 for(const [id] of options18){
 const raw=o.places18?.[id]||(id==="learn"?o.places18?.courses:null);
 if(id===goal18||!raw||typeof raw!=="object")continue;
 const slot=decode18(raw);
 if(slot.page!=="goals"&&slot.page!=="search")places18[id]=place18(slot);
 }
 apply18(s);
}
function apply18(s){
 state=s;answer=s.quiz18;key=s.legend18;menu=false;mobileRail=false;manual17=false;
 lastPage=s.page;usedAnalog17=s.page==="scope"&&s.scope.kind===1;
}
function label18(s){
 if(s.page==="outline")return lessonNo(s.entry)+" · "+pickRow5(s.entry).row[1];
 if(s.page==="lesson")return unitName("rc")+" · "+["Explore","Derivation","Example","Practice","Guided lab"][s.tab];
 if(s.page==="sample")return unitName(s.unit)+" · "+["Concept","Worked example","Guided lab"][s.unitTab];
 if(s.page==="fe")return "FE · "+feTopics17[s.fid][0];
 if(s.page==="exams")return examTargets[s.exam].name+" · Study map";
 if(s.page==="scope")return (s.scope.kind?"Analog":"Digital")+" scope · "+(s.scope.rf?"Tuned MOSFET":"RC filter");
 if(s.page==="field")return fields[s.field][0];
 if(s.page==="interviews"&&s.round)return "Interviews · "+interviewSets.find(set=>set[0]===s.round)[1];
 if(s.page==="ref"&&s.topic)return book[s.topic][0];
 if(s.page==="role"||s.page==="prep"||s.page==="work")return (s.page==="role"?"":actions[s.page]+" · ")+roleFor(s.chosen).name;
 if(s.page==="family"&&s.family)return directoryOf(s.family)[0];
 if(s.page==="paths"&&s.family)return "Careers · "+directoryOf(s.family)[0];
 return ({paths:"Career paths",compare:"How five grid teams share a project"})[s.page]||actions[s.page]||"Learn";
}
// The lesson that the reader opened last, such as 5.7. Nothing for a reader who has not opened one.
function lastLesson(){
 const m=/^module-(\d+)\/lesson-(\d+)$/.exec(AD.getLastVisited()||"");
 return m&&CURRICULUM.getLesson(+m[1],+m[2])?+m[1]+"."+ +m[2]:"";
}
// The first page of an area is only a list. Nobody left work there.
const front18=p=>["goals","learn","path","paths","projects","practice"].includes(p.page)||p.page==="interviews"&&!p.round||p.page==="ref"&&!p.topic;
// What Home offers to go on with: the page that was open last, or the last lesson if that page is a list.
function resume18(){
 const current=activity18(),entry=lastLesson(),lesson=entry?{...current,page:"outline",entry}:null;
 return current.page==="outline"||front18(current)||lesson&&["field","family"].includes(current.page)?lesson:current;
}
// Other places that the reader left, one for each area. An older version saved Lesson 10-1 for readers who had never opened it.
function earlier18(resumed){
 const opened=key=>key!=="10.1"||key===lastLesson()||AD.isLessonDone(10,1);
 const rows=options18.filter(([id])=>id!==goal18&&places18[id]).map(([id])=>["choose18-"+id,places18[id]]);
 rows.unshift(["stay18",activity18()]);
 const names=new Set(resumed?[label18(resumed)]:[]);
 return rows.filter(([,p])=>!front18(p)&&(p.page!=="outline"||opened(p.entry))&&!names.has(label18(p))&&names.add(label18(p))).map(([act,p])=>btn(act,label18(p),"elink")).join("");
}
function lessonsDone(){
 const done=AD.getProgress().lessons;
 return CURRICULUM.modules.reduce((n,m)=>n+m.lessons.filter(l=>done["m"+m.id+"l"+l.id]===true).length,0);
}
// Has the reader done more than look around? Before that, the home page keeps offering every goal.
function started18(){
 return !!AD.getLastVisited()||lessonsDone()>0||Object.keys(state.progress).length>0||state.scope.task>=0||state.scope.quiz>=0||state.fans.some(a=>a>=0)||state.done.length>0||String(state.marked)!==String(defaultState().marked);
}
// Read progress from the same records as the lesson tree, including lesson zero.
function homeProgress(current){
 if(current.page==="outline"){
 const {mod}=pickRow5(current.entry),done=AD.getProgress().lessons;
 const completed=mod[2].filter(([id])=>done["m"+mod[0]+"l"+id]===true).length;
 return completed+" of "+mod[2].length+" lessons complete in Module "+mod[0];
 }
 if(current.page==="fe")return current.fans.filter(a=>a>=0).length+" of "+feTopics17.length+" FE quick checks tried";
 const count=lessonsDone();
 return count?count+" of "+CURRICULUM.modules.reduce((n,m)=>n+m.lessons.length,0)+" lessons complete":"";
}
function returningHome(){
 const current=resume18(),group=option18(goal18),more=earlier18(current);
 const lesson=current?.page==="outline"?pickRow5(current.entry):null,progress=current?homeProgress(current):"";
 const card=lesson?'<span>'+ico("learn")+'Module '+lesson.id+'</span><h2>'+label18(current)+'</h2><p>'+progress+'</p><a class="ebutton" data-action="resume" href="#module-'+current.entry.replace(".","/lesson-")+'">Continue this lesson'+ico("link")+'</a>':
 current?'<span>'+ico(group[1])+group[2]+'</span><h2>'+label18(current)+'</h2>'+(progress?'<p>'+progress+'</p>':'')+btn("resume","Continue where you left off"+ico("link"),"ebutton"):
 '<span>'+ico("learn")+'Start at the beginning</span><h2>First Circuits</h2><p>Seven questions show which of the nine beginner lessons you need.</p><a class="ebutton" href="#module-33/lesson-0">Start here'+ico("link")+'</a>';
 return '<div class="returning"><h1>Welcome back</h1><div class="switch18">'+
 '<section class="current18">'+texture+card+(more?'<div class="earlier18"><small>You were also here</small>'+more+'</div>':'')+'</section>'+
 '<section class="choices17"><h2>Or do something else</h2><nav aria-label="Areas of the site">'+areaRows()+'</nav></section></div>'+
 '<footer class="course-tools"><a href="#path">Learning path</a>'+btn("records","Learning data","elink")+'</footer></div>';
}
function choose18(id){
 const option=option18(id);if(!option||id===goal18)return;
 if(goal18)places18[goal18]=place18(activity18());
 const prior=places18[id],base=prior||{...defaultState(),page:option[4]};
 const next=decode18({...base,progress:state.progress,done:state.done,marked:state.marked,tryHz:state.tryHz,pace:state.pace,fans:state.fans,caseValues:state.caseValues,feVersion:feSpec17.id,fid:prior?.fid??state.fid,compact:state.compact});
 goal18=id;delete places18[id];apply18(next);render();persist();
 const first=[...main.querySelectorAll("button,summary,input,select")].find(n=>n.offsetHeight&&!n.disabled);
 first?.focus({preventScroll:true});
}
const saved=k=>btn("save-"+k,ico("save")+(state.marked.includes(k)?"Saved":"Save"),"ebutton",'aria-pressed="'+state.marked.includes(k)+'" aria-label="Bookmark '+book[k][0]+'"');

function chrome(){
 host.classList.toggle("start17",state.page==="goals");
 q(".home-link small").hidden=atHome||state.page==="goals";

 q(".ecur").innerHTML=ico("ref")+"<span>Reference</span>";q(".ecur").setAttribute("aria-pressed",!atHome&&state.page==="ref");

 q(".esearch").innerHTML=ico("search")+'<span>Search topics, equations, career paths…</span><b>Search</b><kbd>/</kbd>';
 q(".emenubtn").innerHTML=ico(menu?"close":"menu")+"<span>Menu</span>";q(".emenubtn").setAttribute("aria-expanded",menu);
 const area=({scope:"practice",tuned:"practice",outline:"learn",path:"learn",lesson:state.returnPractice?"practice":"learn",sample:state.returnPractice?"practice":"learn",family:"jobs",field:"learn",compare:"jobs",paths:"jobs",role:"jobs",exams:"fe",prep:"interviews",work:"projects"})[state.page]||state.page;
 const links=[["learn","Learn"],["jobs","Career paths"],["fe","FE exam"],["practice","Practice"],["interviews","Interviews"],["projects","Projects"]];
 const active=atHome?"":area;
 const nav='<nav class="enav" aria-label="Main">'+links.map(([k,n])=>btn(k,ico({practice:"labs",interviews:"prep",projects:"work"}[k]||k)+n,"",k===active?'aria-current="page"':"")).join("")+'</nav>';
 const sidebar=nav;
 const savedList='<div class="mini">Bookmarks</div><div class="esaved">'+(state.marked.map(k=>btn("topic-"+k,ico("save")+book[k][0])).join("")||"<p>Reference pages that you save appear here.</p>")+'</div>';
 q(".eside").innerHTML=sidebar;
 q(".emenu").hidden=!menu;q(".emenu").innerHTML=menu?nav.replace('</nav>',btn("ref",ico("ref")+"Reference","",active==="ref"?'aria-current="page"':"")+'</nav>')+savedList:"";
 const lessons=q(".phoneLessons5");
 lessons.setAttribute("aria-controls",inReader()?"sidebar":"tree-list5");
 lessons.setAttribute("aria-expanded",inReader()?String(document.getElementById("sidebar").classList.contains("open")):String(mobileRail));
}
function lab(){
 if(state.tab===4)return '<section class="einstrument" aria-label="Loaded and unloaded RC filter"><div class="efigs"><div class="ecircuit"><div class="ecaption"><span class="mini">Circuit</span>'+btn("key",ico("key")+"Symbols","","aria-expanded="+key)+'</div><svg class="epic" id="eed-net" role="img"></svg></div><div class="egraph"><div class="ecaption" id="eed-legend"></div><svg class="epic" id="eed-trace" role="img"></svg></div></div><div class="ekey" '+(key?"":"hidden")+'><strong>R</strong> and the load are resistors (zigzags). <strong>C</strong> is a capacitor (parallel plates). Dots connect wires, open circles mark voltage terminals, and stacked lines mark ground.</div><div class="ereads" aria-live="polite"></div></section>';
 const knobs=[["r","Resistance",1,22,1],["c","Capacitance",1,47,1],["f","Frequency",200,2000,50]];
 return '<section class="einstrument" aria-label="Interactive filter"><div class="einstHead"><h3>'+ico("wave")+'Signal explorer</h3><div class="erow">'+go("rcbench","Scope")+modes("mode-",["Sine","Step","Bode"],state.mode,"emodes")+btn("reset",ico("reset")+"<span>Reset</span>","ecorner",'aria-label="Reset filter values"')+'</div></div><div class="efigs"><div class="ecircuit"><div class="ecaption"><span class="mini">Circuit</span>'+btn("key",ico("key")+"Symbols","","aria-expanded="+key)+'</div><svg class="epic" id="eed-net" role="img"></svg></div><div class="egraph"><div class="ecaption" id="eed-legend"></div><svg class="epic" id="eed-trace" role="img"></svg></div></div><div class="ekey" '+(key?"":"hidden")+'><strong>R</strong> is the resistor (zigzag). <strong>C</strong> is the capacitor (parallel plates). A dot joins wires, the open circles are voltage terminals and the stacked lines mark the ground reference for both voltages.</div><div class="eknobs">'+knobs.slice(0,state.mode===1?2:3).map(([k,n,lo,hi,step])=>'<label><span>'+n+'<output id="eed-v'+k+'"></output></span><input type="range" aria-label="'+n+'" data-set="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+state[k]+'"></label>').join("")+'</div><div class="ereads" aria-live="polite" aria-atomic="true"></div></section>';
}
const freq=f=>f>=1000?(f/1000).toFixed(2)+" kHz":(f<100?f.toFixed(1):Math.round(f))+" Hz";
const tm=seconds=>seconds>=0.001?(seconds*1000).toFixed(2)+" ms":Math.round(seconds*1e6)+" µs";
const round=(v,n)=>v.toFixed(n).replace("-","−");
const line=(d,col="var(--ink)",w=1.8,other="")=>'<path d="'+d+'" stroke="'+col+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round" stroke-linecap="round" '+other+'/>';
const label=(x,y,v,col="var(--ink)",size=13,anchor="middle",family="inherit")=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" style="font-family:'+family+';font-size:'+size+'px" text-anchor="'+anchor+'">'+v+'</text>';
const dot=(x,y,r,c,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(fill||c)+'" stroke="'+c+'" stroke-width="1.8"/>';
function redraw(){
 const net=q("#eed-net"),graph=q("#eed-trace");if(!net||!graph)return;
 const trial=state.tab===4?record("rc").trial:0,r=state.r,c=state.c*(trial===1?2:1),f=state.f,mode=state.tab===4?0:state.mode,K=trial===2?10/(10+r):1,tau=r*c*1e-6*K,fc=1/(2*Math.PI*tau),gain=K/Math.hypot(1,f/fc),db=20*Math.log10(gain),phase=-Math.atan(f/fc);
 const cyan="var(--a)",gold="var(--b)",muted="var(--sub)",paper="var(--scope)",grid="var(--grid)",mono="var(--mono)";
 const vals={r:r+" kΩ",c:c+" nF",f:freq(f)};
 for(let el of main.querySelectorAll("[data-set]")){
 const k=el.dataset.set;el.style.setProperty("--pos",(el.value-el.min)/(el.max-el.min)*100+"%");el.setAttribute("aria-valuetext",vals[k]);q("#eed-v"+k).textContent=vals[k];
 }
 const step=mode===1,bode=mode===2;
 const readings=step?[["Time constant",tm(tau)],["10–90% rise",tm(tau*Math.log(9))],["Cutoff",freq(fc)],["At 200 µs",round(1-Math.exp(-2e-4/tau),3)+" V"]]:[["Cutoff",freq(fc)],["Gain",round(db,2)+" dB"],["Phase",round(phase*180/Math.PI,1)+"°"],["Output peak",round(gain,3)+" V"]];
 q(".ereads").innerHTML=readings.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join("");
 const rel=f/fc;
 if(q("#eed-live"))q("#eed-live").textContent=step?"The capacitor reaches 63.2% of its final voltage after "+tm(tau)+". Increasing either R or C slows the rise.":"At "+freq(f)+" ("+Number(rel.toPrecision(3))+" × cutoff), the output has "+(gain*100).toFixed(1)+"% of the input amplitude and lags by "+(-phase*180/Math.PI).toFixed(1)+"°.";
 if(q("#eed-eq"))q("#eed-eq").textContent=" = "+freq(fc);
 const a=net.clientWidth,h=net.clientHeight,w=graph.clientWidth,z=graph.clientHeight;if(!a||!w)return;
 let xL=Math.max(24,a*.105),xR=a-xL,xC=Math.round(a*.68),yR=Math.round(h*.34),center=Math.round(a*.38),rx=Math.min(6,a*.019),yC=Math.round(h*.63),gy=h-22;
 if(trial===2){xC=Math.round(a*.47);center=Math.round(a*.275);rx=Math.min(5,a*.015);yR=Math.round(h*.29);yC=Math.round(h*.66)}
 const sym=(x,y,t,col)=>label(x,y,'V<tspan dy="3" style="font-size:11px">'+t+'</tspan>',col,15);
 let path='M'+xL+' '+yR+'H'+(center-rx*5);
 for(let i=-4;i<=4;i++)path+='L'+(center+i*rx)+' '+(yR+(i%2===0?-7:7));
 path+='L'+(center+5*rx)+' '+yR+'H'+xR+'M'+xC+' '+yR+'V'+(yC-5)+'m-16 0h32m0 10h-32m16 0V'+gy+'m-13 0h26m-21 5h16m-11 5h6';
 net.setAttribute("viewBox","0 0 "+a+" "+h);net.setAttribute("aria-label","Input through a "+vals.r+" resistor to the output. A "+vals.c+" capacitor joins the output to ground.");
 net.innerHTML=line(path,"var(--ink)",2)+dot(xC,yR,2.7,"var(--ink)")+dot(xL,yR,4,cyan,paper)+dot(xR,yR,4,gold,paper)+sym(xL,yR-19,"in",cyan)+sym(xR,yR-19,"out",gold)+label(center,yR-22,"R",muted,13)+label(center,yR+29,vals.r,"var(--ink)",14,"middle",mono)+label(xC-25,yC+4,"C",muted,13,"end")+label(xC-25,yC+24,vals.c,"var(--ink)",14,"end",mono);
 if(trial===2){
 const xp=Math.round(a*.81),tx=(xp+xC)/2;
 const loadPath='M'+xp+' '+yR+'V'+(yC-20)+'l-6 4 12 8 -12 8 12 8 -12 8 6 4V'+gy+'m-13 0h26m-21 5h16m-11 5h6';
 net.innerHTML+=line(loadPath,"var(--ink)",2)+dot(xp,yR,2.7,"var(--ink)")+label(tx,yC-4,"Load",muted,12)+label(tx,yC+15,"10 kΩ","var(--ink)",12,"middle",mono);
 net.setAttribute("aria-label",net.getAttribute("aria-label")+" A 10 kilohm load is in parallel with the capacitor.");
 }
 const left=45,right=w-18,top=17,bottom=z-33,ww=right-left,hh=bottom-top,xx=t=>left+ww*t;
 const y=v=>step?top+(1.08-v)*hh/1.16:bode?top+(3-v)*hh/83:top+hh*(1.15-v)/2.30;
 const logX=n=>xx((Math.log10(n)-1)/5);
 let drawing="",xvals=bode?[[0,"10"],[.2,"100"],[.4,"1k"],[.6,"10k"],[.8,"100k"],[1,"1M"]]:step?[[0,"0"],[.2,"0.4"],[.4,"0.8"],[.6,"1.2"],[.8,"1.6"],[1,"2"]]:[[0,"0"],[1/3,"1"],[2/3,"2"],[1,"3"]];
 const yvals=step?[1,.5,0]:bode?[0,-20,-40,-60,-80]:[1,0,-1];
 for(let i=0;i<=(bode?10:12);i++)drawing+=line('M'+xx(i/(bode?10:12))+' '+top+'V'+bottom,grid,1);
 for(let [v,txt] of xvals)if(!bode||w>=330||v===0||v===.4||v===.8||v===1)drawing+=label(xx(v),z-13,txt,muted,11.5,"middle",mono);
 for(let v of yvals)drawing+=line("M"+left+" "+y(v)+"H"+right,v===0?"color-mix(in srgb,var(--sub) 52%,var(--grid))":grid,1)+label(left-8,y(v)+4,(v+"").replace("-","−")+(bode?"":" V"),muted,11.5,"end",mono);
 if(!step&&!bode)for(let v of [.5,-.5])drawing+=line("M"+left+" "+y(v)+"H"+right,grid,1);
 const series=fn=>{let d="";const N=Math.ceil(ww*1.3);for(let i=0;i<=N;i++){const t=i/N;d+=(i?"L":"M")+xx(t).toFixed(2)+" "+y(fn(t)).toFixed(2)}return d};
 const bodeDb=hz=>-10*Math.log10(1+(hz/fc)**2);
 if(bode){
 const d=series(t=>bodeDb(10**(1+5*t)));
 drawing+=line("M"+logX(fc)+" "+top+"V"+bottom,cyan,1.5,'stroke-dasharray="4 5"')+line(d,gold,2.4)+dot(logX(fc),y(bodeDb(fc)),3,cyan,paper)+dot(logX(f),y(db),4,gold,paper);
 }else{
 const input=step?"M"+left+" "+y(0)+"V"+y(1)+"H"+right:series(t=>Math.sin(2*Math.PI*f*.003*t));
 const out=series(t=>step?1-Math.exp(-t*.002/tau):gain*Math.sin(2*Math.PI*f*.003*t+phase));
 drawing+=line(input,cyan,1.9,'stroke-dasharray="5 4"')+line(out,gold,2.4);
 if(step)drawing+=dot(xx(.1),y(1-Math.exp(-.0002/tau)),3,gold,paper);
 }
 graph.setAttribute("viewBox","0 0 "+w+" "+z);
 graph.innerHTML=drawing;

 graph.setAttribute("aria-label",bode?"Log frequency magnitude plot. Cutoff "+freq(fc)+". Selected gain "+round(db,2)+" dB.":step?"One volt step. Time constant "+tm(tau)+".":"One volt peak sine at "+freq(f)+". Output "+round(gain,3)+" volts peak, phase "+round(phase*180/Math.PI,1)+" degrees.");
 q("#eed-legend").innerHTML='<div class="elegend"><span><i class="in"></i>'+(bode?"Cutoff":"Input")+'</span><span><i></i>'+(bode?"Gain":"Output")+'</span></div><span class="esmall">'+(bode?"dB · Hz":"Time (ms)")+'</span>';
}

const title=(t,action="")=>'<div class="etitle"><h1>'+t+'</h1>'+action+'</div>';
const rule=(k,formula,more="")=>'<div class="erule"><div class="mini">'+k+'</div><div class="equation">'+formula+'</div>'+more+'</div>';
const more=(k,p)=>'<details><summary>'+k+'</summary><p>'+p+'</p></details>';
const foot=(a,b)=>'<div class="erow eapart efoot">'+a+b+'</div>';

function lesson(){
 const tabs='<div class="etabs rc-tabs">'+[[0,"Explore"],[1,"Derivation"],[2,"Example"],[4,'<span>Guided </span>Lab'+(state.done.includes("rc")?" ✓":"")],[3,"Practice"]].map(([n,label])=>btn("tab-"+n,label,"",'aria-pressed="'+(state.tab===n)+'"')).join("")+'</div>';
 let body="";
 if(state.tab===4){body=rcExperiment()+endUnit("rc")}else if(state.tab===0){
 body=lab()+btn("tab-4",ico("labs")+(state.done.includes("rc")?"Review lab":"Guided lab")+" · Why did the output shrink?"+ico("link"),"lab-launch")+'<div class="epair"><article class="ereader"><h2>Why it works</h2><p>At higher frequencies the capacitor presents less impedance. More of the input voltage drops across the resistor, leaving less at the output.</p><p id="eed-live"></p></article>'+rule("Cutoff frequency",cut+'<span id="eed-eq"></span>','<p>Calculated for an ideal source and an unloaded output.</p>')+'</div>';
 }else if(state.tab===1){
 body='<article class="estack"><h2>From voltage division to cutoff</h2><p>Take the output across the capacitor. Use an ideal source and assume the load draws no current.</p>'+rule("01   ·   Capacitor impedance","<span>Z<sub>C</sub> = </span>"+frac("1","jωC"),"<p>Here ω = 2πf is angular frequency and j is the imaginary unit.</p>")+rule("02   ·   Divide the input voltage","<span>H(jω) = </span>"+frac("Z<sub>C</sub>","R + Z<sub>C</sub>")+"<span> = </span>"+frac("1","1 + jωRC"),"<p>Multiply the numerator and denominator by jωC. H is the complex output-to-input ratio.</p>")+rule("03   ·   Find the corner","<span>|H| = </span>"+frac("1","√(1 + (ωRC)²)"),"<p>At 1/√2 of the low-frequency amplitude, ωRC = 1. Solving for f gives the cutoff frequency.</p>")+rule("Result",cut,"<p>At this point the gain is about −3.01 dB and phase is −45°.</p>")+'</article>'+foot(go("topic-cap","Look up impedance"),go("tab-2","Worked example"));
 }else if(state.tab===2){
 body='<article class="estack"><h2>Size a sensor filter</h2><p>A sensor produces a 1 V peak sine at 1 kHz. How much reaches an ideal high-impedance input through a 10 kΩ resistor with a 22 nF capacitor to ground?</p>'+rule("01   ·   Calculate the time constant","τ = RC = 220 µs","<p>Convert 10 kΩ to 10,000 Ω and 22 nF to 22 × 10⁻⁹ F.</p>")+rule("02   ·   Find the cutoff",cut+"<span>≈ 723 Hz</span>")+rule("03   ·   Evaluate the gain","<span>|H| = </span>"+frac("1","√(1 + (1000/723.4)²)")+"<span>≈ 0.586</span>","<p>The output is about 0.586 V peak. It lags the input by roughly 54.1°. A low input impedance at the next stage would change this result.</p>")+'<div class="erow">'+btn("load-example","Try these values in the lab","eprimary")+go("tab-3","Practice")+'</div></article>';
 }else{
 body='<article class="estack"><span class="mini">Concept check</span><h2>What happens if you double the capacitance?</h2><p>The resistor stays at 10 kΩ. Change the capacitor from 22 nF to 44 nF. How does the cutoff frequency change?</p><div class="eoptions">'+["It doubles.","It stays the same.","It halves."].map((v,i)=>btn("answer-"+i,"<b>"+"ABC"[i]+"</b> "+v,"",'aria-pressed="'+(i===answer)+'"')).join("")+'</div><div aria-live="polite">'+(answer<0?more("Hint","Write the cutoff frequency in terms of R and C. Which term is in the denominator?"):'<div class="erule"><h3>'+(answer===2?"Correct. The new cutoff is about 362 Hz.":"Check the denominator.")+'</h3><p>'+(answer===2?"Doubling C doubles the time constant. Since cutoff is inversely proportional to RC, the cutoff halves.":"The product RC doubles. What happens when you divide a fixed number by twice its original denominator?")+'</p></div>')+'</div></article>'+foot(go("tab-1","Review derivation"),go("double","Check in the lab"));
 }
 return lessonNav("rc")+title("RC low-pass filter",'<span class="rc-actions">'+go("topic-rc","Quick reference")+saved("rc")+'</span>')+'<p>A resistor (R) and capacitor (C) pass low frequencies and reduce the amplitude of higher ones.</p>'+tabs+body;
}
const library=[
[["Engineering mathematics","Complex numbers, calculus, differential equations, matrices, probability, Fourier series and Laplace transforms.","Predict a circuit’s decay from its differential equation.","topic-tau"],
["Circuit analysis","Ohm’s law, dividers, Kirchhoff’s laws, AC and first-order circuits.",""],
["Signals & systems","Sine waves, Fourier analysis, convolution, filters, sampling and noise. For ADC and DAC circuits, see Analog electronics.",""],
["Electromagnetics","Electric fields, capacitance, magnetic fields and transmission lines.","Relate a physical capacitor to its AC impedance.","topic-cap"],
["Semiconductor physics","Carrier transport, junctions, band diagrams and switching. For circuits with BJTs and MOSFETs, see Analog electronics.","Change the voltage from p to n. Watch the energy step and the width of the empty region."],
["Control systems","Feedback, poles, Bode plots, root locus and PID control.","Recognize how a first-order pole changes the magnitude response.","load-bode"]],
[["Analog electronics","Op-amps, BJT and MOSFET transistor circuits, output stages, filters, oscillators, ADCs, DACs and noise. Audio has a topic of its own.",""],
["Digital electronics","Logic levels, gates, timing, state machines, Verilog and FPGAs. Also processors, memory and networks.",""],
["Embedded systems","Serial buses, bare-metal C, timers, interrupts, sensors and real-time scheduling.",""],
["Power electronics","Switching converters, magnetics, loop stability, gate drive and motor drives.","Budget rail droop during a load transient.","project-0"],
["RF & communications","Matching, amplifiers, mixers, receivers, antennas, link budgets and modulation. Also fiber links and networks.",""],
["Hardware engineering","PCB layout, power integrity, signal integrity and EMC.",""]],
[["Power systems","Three-phase circuits, transformers, motors, faults, relays, substations and transmission planning.","Evaluate a campus connection after an outage.","project-2"],
["Industrial automation","Instrumentation, PLC logic, SCADA, state machines and commissioning.","Decide whether an operator display can be trusted.","case-1"],
["Energy storage","Cell chemistry, charging, fuel gauges, balancing, pack protection and battery management.",""],
["Systems engineering","Trade-offs between speed, cost, noise, size and reliability. Requirements, design margin, power sequencing and tests.",""],
["Engineering practice","Lab measurements, uncertainty, soldering, documentation, troubleshooting and ten problem sets.","Defend a release decision with incomplete evidence.","case-0"],
["Industry applications","Case studies and complete designs: sensors, power supplies, motor drives, batteries, audio, cars, medical devices and factories.",""],
["Screens, PCs and games","What happens inside the cables and boxes that you use every day. It starts with HDMI: its wires, its bits and its version numbers.",""],
["Curious circuits","A circuit draws a curve that never repeats. An amplifier finds a signal far below the noise. A coil tells a nickel from a quarter.",""],
["Audio and music electronics","From the microphone to the loudspeaker: preamplifiers, filters, power amplifiers, crossovers, pedals for distortion, fuzz, echo, wah and phasing, thermal tuning drift, and hum. You can play a synthesizer or pedal board while you change its circuits, and listen to some of the other circuits.",""]]];
const subjectInfo=[["Phasors, calculus & probability","Algebra and trigonometry",["Phase, phasors and geometry","Counting and test coverage","Calculus and differential equations","Matrices and vector fields","Probability and uncertainty"],[["31-1","Sinusoids, phase and threshold crossings"],["31-2","Complex gain and phasors"],["31-3","Counting, sets and test coverage"],["31-4","Coordinate geometry and acceptance limits"],["31-5","Derivatives, integrals and power sensitivity"],["31-6","Differential equations and settling time"],["31-7","Matrices, eigenvectors and calibration"],["31-8","Vectors, flux and circulation"],["3-3","Poles, Zeros and Bode Plots by Hand"],["27-0","AC Power: RMS, Phasors and the Power Triangle"],["11-15","Tolerance Analysis: Worst Case, RSS and Monte Carlo"]],"topic-tau"],["Ohm’s law, dividers & filters","Basic algebra",["Voltage and current","Dividers and impedance","First-order filters"],[["33-1","What moves in a circuit, and is any of it used up?"],["33-2","What does 9 V on a battery mean?"],["33-3","What decides how much current flows?"],["33-4","How do parts in one loop share the voltage?"],["33-5","What happens to the battery current when you add a branch?"],["33-6","How do you read a schematic?"],["33-7","How do two resistors make a smaller voltage?"],["33-8","Why does the voltage drop when you connect something?"],["33-9","How do you measure voltage, current and resistance?"],["31-10","Node voltages and equivalent sources"],["31-6","Differential equations and settling time"],["31-20","Coils in DC circuits"],["31-21","Series and parallel RLC resonance"],["31-22","The ideal transformer"],["2-3","Active Filters"],["3-3","Poles, Zeros and Bode Plots by Hand"],["14-7","Power Supply Filtering"]],"lesson"],["Sampling, spectra & Fourier analysis","Complex numbers",["Frequency and phase","Convolution and Fourier analysis","Sampling and reconstruction"],[["17-2","ADC Fundamentals"],["17-9","Anti-Aliasing and Reconstruction Filters"],["9-7","Jitter and Phase Noise"]],"labs"],["Fields, waves & transmission lines","Vector calculus",["Electric and magnetic fields","Faraday’s law and induction","Propagation and reflection"],[["21-6","Transmission Lines and S-Parameters"],["21-11","Antennas, and the Board They Sit On"],["30-1","Lossy Lines: Why the Eye Closes"]],"topic-cap"],["Junctions, carriers & band diagrams","Circuit analysis",["Carrier transport","PN junctions and diodes","BJT and MOSFET operation"],[["4-4","How carriers move: drift, diffusion and the band diagram"],["4-1","The pn Junction and the Exponential"],["4-2","Diodes in Practice: an Overview"],["5-1","BJT as Voltage-Controlled Current Source"],["6-1","MOSFET Fundamentals"]],"topic-ohm"],["PID, Bode plots & root locus","Complex numbers and differential equations",["Transfer functions and feedback","Stability, Nyquist and root locus","PID and digital control"],[["3-1","Feedback Fundamentals"],["3-3","Poles, Zeros and Bode Plots by Hand"],["3-4","Stability Analysis"],["3-9","Nyquist Stability Criterion"],["3-10","Root Locus Analysis"],["3-13","Digital control: when the loop only looks now and then"],["3-14","How do you cancel a disturbance before the loop sees it?"],["3-15","Why does the loop stop short of the target?"],["3-16","State-space control: matrices, pole placement and observers"],["3-17","The Kalman filter: combining a model with a noisy sensor"],["26-8","Motor Control System"]],"load-bode"],["Op-amps, BJTs, MOSFETs & filters","Circuit analysis",["Bias and small-signal models","Feedback and op-amps","Active filters and noise"],[["1-2","Golden Rules and Basic Configurations"],["2-3","Active Filters"],["2-16","Noise: the Floor You Cannot Design Below"]],"lesson"],["Logic, timing & FPGA design","Voltage and current",["Binary representation and Boolean algebra","Karnaugh maps and gate networks","Registers, state machines and FPGA design","Timing and hazards","From RTL to gates","From gates to a layout"],[["32-1","Binary, hexadecimal and signed fixed point"],["32-2","Boolean algebra and active-low controls"],["32-3","Gates, full adders and overflow"],["32-4","Karnaugh maps and static hazards"],["32-5","Flip-flops, resets and modulo counters"],["32-6","FPGA lookup tables and Verilog"],["32-7","Finite-state machines and sequence detection"],["32-8","Setup, hold and clock skew"],["32-29","Synthesizable Verilog: modules, assignments and latch traps"],["32-30","Finite-state machines and datapaths in Verilog"],["32-31","Self-checking testbenches and verification"],["19-1","Logic Level Fundamentals"],["9-10","Clock Domain Crossing"],["20-2","SPI Signal Integrity"]],"role-chip"],["Microcontrollers, I2C, SPI & RTOS","Digital logic and binary numbers",["Startup, memory-mapped registers and GPIO","Timer outputs, interrupts and serial buses","Read a serial bus message bit by bit","Concurrency, watchdogs and real-time scheduling"],[["19-4","GPIO Electrical Characteristics"],["20-1","I2C Physical Layer & Analog Challenges"],["20-2","SPI Signal Integrity"],["20-14","Which serial bus fits the job? A map of eight buses"],["9-12","Watchdog Timers"],["32-32","Bare-metal C: memory-mapped registers, bit masks and interrupts"],["32-33","Direct memory access (DMA): circular buffers, throughput and cache coherency"],["32-34","First RTOS steps: tasks, queues, mutexes and ISR handoff"]],"role-firm"],["Power supplies, converters & drives","Circuit analysis and MOSFETs",["Switching topologies","Control loops and magnetics","Thermal and transient design"],[["13-2","Buck Converter Basics"],["13-7","Control Loop Fundamentals"],["14-14","Choosing a Core, an Air Gap and a Wire"],["14-15","Core Loss, Skin Depth and Transformer Windings"],["25-16","DC-DC Converter Loop Compensation"],["25-20","Thermal Management for Power Electronics"]],"project-0"],["RF amplifiers, mixers & antennas","Signals and waves",["Matching and S-parameters","Noise figure and link budgets","Receiver architecture"],[["21-6","Transmission Lines and S-Parameters"],["21-7","Noise Figure, the Cascade and Receiver Sensitivity"],["21-10","Receiver and Transmitter Architectures"],["21-17","The Single-Tuned Amplifier"]],"role-rf"],["PCB layout, EMC & signal integrity","Analog and digital circuits",["Schematic review and layout","Power and signal integrity","Board bring-up and validation"],[["10-3","PCB Layout for Analog Circuits"],["29-8","Capacitor Banks: Package, Bias and Antiresonance"],["30-3","The Power Network from Regulator to Die"],["24-13","Signal Integrity Debugging: Measurement and Fixes"],["29-13","From layout to assembled board: Gerber files, surface finishes and reflow"],["29-14","Testing and debugging a board: inspection, test points, JTAG and SWD"]],"related-0"],["Power flow, relays & substations","AC circuits and phasors",["Three-phase and per-unit models","Faults, protection and substations","Load flow and contingencies"],[["27-1","Three-Phase Power and the Per-Unit System"],["27-4","Symmetrical Components and Fault Analysis"],["27-5","Power Flow and the Power-Angle Equation"],["27-9","Substation Engineering"],["27-22","Transmission planning under NERC and ERCOT standards"],["27-23","Relay loadability, coordination and event review"]],"project-2"],["Sensors, PLCs & SCADA","Signals and digital logic",["Field instruments and I/O","PLC sequences and interlocks","SCADA and commissioning"],[["32-9","Motor control, ladder logic and PLC scans"],["32-35","The plant is built. Why not just press Start?"],["32-36","You press Stop. What if the contact is stuck?"],["3-18","The loop keeps swinging. Is it the tuning or the valve?"],["23-4","Industrial Sensor Interface"],["25-12","Industrial 4-20 mA Current Loop"],["26-8","Motor Control System"],["27-24","Substation automation and commissioning evidence"]],"case-1"],["Cells, battery packs & BMS","DC circuits",["Cell behavior and state of charge","Pack protection and balancing","Energy management"],[["15-1","Fuel Gauge Algorithms"],["15-2","Cell Balancing Circuits"],["15-7","Pack Architecture: Series, Parallel and the C-Rate"],["25-2","Battery Management System"]],"role-bms"],["Trade-offs, requirements & testing","A small design project",["Requirements and architecture","Interface control","Verification and validation"],[["11-4","System-Level Trade-offs"],["11-16","Trade Studies and Requirements"],["24-10","Systematic Debug Methodology"]],"related-0"],["Measurement, debug & reliability","Circuit analysis",["Instrument fundamentals","Tolerance and uncertainty","Failure analysis and design reviews"],[["10-5","Test Equipment Essentials"],["10-13","Environmental Testing and Reliability"],["11-15","Tolerance Analysis: Worst Case, RSS and Monte Carlo"],["24-14","Debug Decision Trees and Test-Point Strategy"]],"case-0"],["Sensors, power, audio, cars & medical","Analog and digital systems",["Application requirements","Electrical architecture","Qualification and integration"],[["23-5","Automotive Power System"],["23-6","Medical Instrumentation"],["25-13","Automotive 48 V Mild Hybrid"],["27-21","How the Power Grid Works in Texas"]],"role-air"],["HDMI: wires, bits and versions","Binary numbers and serial buses",["What the cable carries","What the display tells the source","Versions, rates and cables"],[["35-1","What travels through an HDMI cable?"],["35-2","The box says HDMI 2.1. What does that promise?"],["20-17","I2C: who holds the wire during each of the nine clocks?"]],"role-firm"],["Chaos with op-amps, signals below the noise, and metal detectors","Capacitors, coils and op-amps",["A curve that never repeats","Two runs that part","A resistor that gives energy","A signal below the noise","A coil that tells metals apart"],[["38-1","How can five parts make a signal that never repeats?"],["38-2","How can you find a signal that is far smaller than the noise?"],["38-3","How can a coil tell a nickel from a quarter, and why can it never say gold?"],["9-1","LC Oscillators (Colpitts, Hartley)"],["31-21","Series and parallel RLC resonance"]],"role-test"],["Microphones, speakers & synthesizers","Circuit analysis",["From the microphone to the power amplifier","Filters and loudspeakers","Distortion and hum","The circuits of a synthesizer","A tune and its echoes","Wah and phaser pedals","Germanium fuzz and 1 V/oct drift"],[["16-1","Audio Amplifier Fundamentals"],["16-15","Why does an 8 Ω speaker measure 6 Ω?"],["16-16","Why does a crossover for 8 Ω miss with a real speaker?"],["16-17","How does a distortion pedal make one note sound like many?"],["28-3","The Audio Signal Chain"],["2-3","Active Filters"],["39-1","How can one capacitor play every note?"]],"role-firm"]];
const extraRoles=[["test","Electrical integration & test","Turn a requirement into a repeatable test with a fixture drawing, measurement uncertainty and unambiguous pass criteria.","Script instrument commands and data capture with a mock instrument. Exercise timeouts, invalid samples and a second board revision.","Compare lots, isolate a regression, document containment and prove the fix with a repeat run.","Submit a test plan, annotated traces, reproducible CSV, defect report and a short decision memo.","Every unit fails on fixture B and passes on A. Would you stop shipments?","Contain suspect results. Cross the same units, channels and fixtures in random order. Check the reference, calibration and contact resistance. Quantify repeatability before releasing retested units."],["sys","Electrical systems & requirements","Convert a customer need into operating modes, measurable requirements, interface limits, acceptance methods and owners.","Learn model-based systems engineering with SysML context, sequence, requirements and state diagrams. Allocate current, latency and reliability budgets.","Run a trade study, failure modes and effects analysis, and change review. Separate product verification from validation in realistic use.","Hand over an interface control document, architecture, requirements-to-test matrix and signed-off change proposal for a power module.","Two suppliers meet their specifications. Why does the complete system reset?","Draw the interface and timing assumptions. Include harness drop, startup order and reset duration. Allocate a measurable system limit, identify who owns it and name the regression test."],["field","Data-center electrical & commissioning","Read a one-line from utility to rack. Map switchgear, generators, automatic transfers, uninterruptible power supplies, static bypass and redundant paths.","Calculate kW, kVA, capacity after one loss and energy reserve. Evaluate shared failure points and coordination assumptions.","Review simulated transfer records, monitoring alarms, acceptance criteria and corrective action. Learn how to identify applicable project codes and who approves procedures.","Deliver a marked one-line, capacity sheet, failure matrix, simulated integrated test report and corrective-action ticket.","A site has N+1 UPS modules. Can one downstream breaker still take down both racks?","Trace each energized path to the load in normal, bypass and maintenance states. Find shared distribution and dependencies. Use the failed-state load and rating basis before claiming redundancy."],["automation","Industrial automation & controls","Read a piping and instrumentation diagram. Derive a point list, loop diagram, scaling, alarm limits and failure indications for a simulated pump.","Implement a PLC scan, timers, permissives, interlocks and modes in ladder and structured text. Add a human-machine interface and trace a stale input.","Tune a sampled PID controller with saturation, anti-windup and delay. Test sensor failure, manual transfer and restart in a simulator. Distinguish process control from independent safety functions.","Build a virtual station with an I/O list, sequence chart, trend history, fault log and factory acceptance tests.","The tank level rises while the displayed value stays fixed. What would you check before tuning the loop?","Compare simulated process truth, raw signal, scaled value, timestamp, quality flag and controller mode. Check for a frozen input and a saturated output. Show a defined fault response and recovery."],["store","Grid batteries & plant controls","Distinguish battery management, inverter control, plant controller and energy management. Define command authority, units, signs and capability limits.","Translate dispatch to a feasible plant command with state-of-charge, thermal and grid limits. Reconcile meter data at the interconnection.","Simulate communications loss, stale measurements and a curtailed inverter. Link tests to vendor interfaces and acceptance criteria.","Create a plant control diagram, signal dictionary, dispatch trace, vendor discrepancy and acceptance report.","The operator requests 50 MW but the meter shows 42 MW. Is this a battery fault?","Compare available power and energy, active limits, inverter status, point of measurement, losses, units and timestamps. Trace one command end to end and show what data would distinguish clipping from stale feedback."],["bms","Battery management & pack validation","Identify simple cell model parameters from pulse data, calibrate a current sensor, reconcile charge balance and quantify drift and uncertainty.","Model pack variation, thermal derating, balancing, contactor state and diagnostic coverage using synthetic data.","Replay a battery controller test with injected sensor bias, communication loss and voltage sag. Compare the modeled plant with controller decisions.","Provide cell-model residuals, a fault matrix, annotated telemetry and a design verification plan and report.","One cell looks weak only on acceleration. Capacity loss or measurement error?","Compare relaxed voltage, load-dependent sag, temperature, current direction and sensor offsets. Fit an effective resistance and test a second pulse. Use a controlled capacity dataset before diagnosing lost capacity."],["ev","Automotive electronics & vehicle integration","Extend CAN wiring to message databases, arbitration, counters, timeouts, diagnostics and wake/sleep state machines.","Create a requirements-based test plan for a controller revision. Introduce Automotive SPICE and ISO 26262 concepts with explicit scope checks.","Analyze timestamps from a simulated vehicle network. Inject a stuck-awake module, lost frame and reset. Track software versions and regression results.","Submit a power-state chart, decoded network capture, traceable tests, failed-case replay and release recommendation.","The parked vehicle drains its battery after a software update. Where do you start?","Align current with network wake events, gateway requests and reset causes. Estimate charge lost per night, isolate one change at a time and prove normal sleep plus valid wake behavior."],["air","Avionics & aerospace electrical systems","Allocate power, bonding, signal return and connector limits. Read a harness drawing and identify common-cause failures in redundant channels.","Use bus timing and fault evidence. Compare a commercial aircraft assurance example with a space qualification case, keeping standards tied to the actual program.","Build an environmental qualification matrix, separate acceptance from qualification, and defend an anomaly disposition after a design change.","Deliver an electrical interface specification, harness table, qualification rationale and review-board presentation.","Two redundant channels fail at the same instant during a thermal cycle. What is your first hypothesis?","List shared supplies, references, harnesses, software and test fixtures. Verify timing and instrument validity. Choose a reversible discriminating test, then revisit the independence claim."],["power","Power electronics & conversion","Reconcile an efficiency map with switching, conduction and magnetic losses. Budget thermal rise and worst-case tolerances.","Compare averaged loop response to step data with defined load slew, probe point and parasitics. Evaluate safe operating area and alternatives.","Branch to multiphase rail tuning or inverter control, sampled delay and grid events. Defend the model limits and propose validation.","Produce a loss model, transient overlay, thermal budget, trade study and a measurement plan with acceptance criteria.","A rail passes steady load but resets on a fast step. Should we double the capacitance?","Compare immediate resistive and inductive drop, charge deficit and loop recovery. Check effective capacitance and stability. Predict a change and test it at the load."],["firm","Embedded firmware & board bring-up","Bring up a peripheral in bare-metal C, check the pin with a scope and isolate a timing fault.","Trace reset to main, then follow a volatile register write to a pin. Check bit masks, interrupts, shared buffers, task deadlines and watchdog recovery against captured edges.","Bisect an intermittent initialization failure across board revisions. Add reproducible build, recovery and regression procedures.","Submit a tested driver, logic trace, timing budget, build instructions and bug postmortem.","Why does adding a log line fix first boot?","Test timing, uninitialized state and concurrency hypotheses. Replace text output with a timestamped event trace, reproduce on cold starts and prove the actual ordering requirement."],["chip","Digital design verification","Build sequential and combinational logic in a hardware description language. Read timing diagrams and analyze crossings between clock domains.","Write a scoreboard, assertions and constrained-random tests. Introduce SystemVerilog and Universal Verification Methodology (UVM) concepts.","Reproduce a failing seed, close a coverage hole, review vacuous passes and distinguish design defects from testbench defects.","Hand in a verified FIFO or bus peripheral, coverage report, failing seed, waveform and defect fix.","All tests pass, yet data is occasionally lost under backpressure. Why?","Inspect protocol assumptions and concurrent full, read and write conditions. Add an independent transaction model and assertion. Force the uncovered combination and check that an intentionally broken implementation fails."],["rf","RF systems & test","Build a link budget with losses, noise figure and compression headroom. Model instrument dynamic range.","Interpret network analyzer files. Move the calibration plane, estimate fixture loss and compare conducted with radiated results.","Sweep temperature and channel. Separate interference, nonlinearity and measurement artifacts with controlled tests.","Submit a reference-plane drawing, budget, traceable sweep and failed-unit investigation.","A receiver loses 3 dB of sensitivity after a fixture change. How do you isolate it?","Check the calibration plane and source level at the device. Repeat with a reference unit, interchange cables and compare loss versus frequency before changing the receiver."],["fae","Field applications & technical sales","Translate a customer complaint to a reproducer and a measurable design objective. Compare options with supply, cost and support constraints.","Review a schematic against datasheet limits, design an evaluation plan and prioritize the smallest change that tests your hypothesis.","Practice a customer call, write an escalation packet and defend a technically honest recommendation when your product is a poor fit.","Deliver a redlined schematic, two-page application note, test evidence and a five-minute customer briefing.","A customer insists the converter is defective but the evaluation board is clean. What can you promise?","Align on a pass criterion and shared setup. Compare layout, supply, firmware and measurement method. Offer a time-bound next test, explicit uncertainty and an escalation owner."],["server","Server & AI platform integration","Compare client and server power-up. Trace standby rails, board management controller logs, firmware handshakes, reset and peripheral enumeration.","Triangulate board capture, Linux events, PCIe link state and telemetry. Track known-good configuration, firmware revision, load and temperature.","Automate a cold-start test matrix. Compare failure rates and affected populations, control confounders and defend release or containment.","Publish a synthetic platform block diagram, interface budget, fault timeline, regression summary and supplier-facing issue report.","One card disappears after cold boot on one firmware version. What would distinguish power, timing, signal integrity and enumeration?","Start with a reproducible baseline. Correlate power-good, clock and reset to link training, firmware and OS logs. Cross board, image and slot independently. Retest the fix across corners with explicit sample limits."]];
const fields=library.flat();
// Every module has one home topic, so a new lesson shows up under its topic by itself.
// The second entry names lessons of other modules that belong to the topic too.
// A topic without a module of its own shows them in this order, so put the basics first.
const topicModules=[
 [[31],""],
 [[33],"31.1 31.2 27.0"],
 [[],"31.1 31.2 31.19 31.13 31.14 31.17 31.12 31.16 3.3 2.3 21.5 17.2 17.3 17.9 17.4 17.13 9.7 2.16 3.13"],
 [[],"31.11 31.8 31.20 31.22 31.15 21.6 30.1 29.1 29.3 21.1 21.11 21.15 18.8 18.9 14.14 14.15 25.10 22.1 22.3 22.6 27.2 27.17"],
 [[4],"5.25 5.26 5.30 6.6 6.7 6.15 6.20 6.22 7.12"],
 [[3],"1.8 8.1 9.6 11.7 13.7 13.14 25.16 27.6 31.6 31.7 31.12 31.14"],
 [[1,2,5,6,7,8,9,17],"3.2 3.4 3.5 3.6 3.7 4.2 16.1 16.8 18.3 18.4 18.6 18.7 20.4 21.17 25.15 28.1 28.2"],
 [[19,32,34],"6.10 9.8 9.14"],
 [[20],"9.11 9.14 18.1 18.8 18.10 19.9 23.3 23.7 29.14 32.14 32.16 32.18 32.20 32.21 32.23"],
 [[13,14],"3.8 6.11 6.12 6.13 6.14 6.15 6.16 6.17 6.22 6.24 7.6 7.7 7.12 12.6 12.14 18.5 23.1 23.2 24.1 24.2 24.3 24.4 24.12 25.3 25.5 25.6 25.7 25.9 25.10 25.11 25.13 25.17 25.18 25.23 25.24 26.1 26.2 26.8 26.10 27.39"],
 [[21],"2.13 8.1 9.3 9.6 9.7 23.10 30.1 31.15 31.19 32.11 32.12"],
 [[22,29,30],"10.2 10.6 10.8 10.11 10.12 14.2 14.3 18.5 19.8 23.3 24.8 24.9 25.14 25.19"],
 [[27,37],"25.24 31.22"],
 [[],"32.9 32.35 32.36 3.18 23.4 25.12 26.5 25.8 25.4 18.3 18.6 18.7 26.4 18.8 18.9 18.10 19.10 20.5 20.6 25.21 27.25 26.8 27.39 27.24 27.26"],
 [[15],"13.13 23.7 25.11 26.7"],
 [[11],"12.5 32.24"],
 [[10,12,24],"27.19 29.14"],
 [[18,23,25,26],"29.12"],
 [[35,36],"20.9 20.14 20.17 29.3"],
 [[38],""],
 [[16,28,39],"2.3 2.5 2.6 2.16 5.16 5.29 7.2 17.9 18.4 23.8 25.1 26.9 31.13 31.21"]
];
// The topic for the line above a lesson: the one whose page the reader opened last, if it lists the lesson, or else the topic of the module.
let openTopic=-1;
const homeOf=id=>topicModules.findIndex(row=>row[0].includes(id));
// The way through a topic follows its own modules. The curriculum asks for the one before and the one after.
window.wayOfTopic=id=>{const i=homeOf(id);if(i<0)return null;const row=topicModules[i][0],at=row.indexOf(id);return {name:fields[i][0],href:"#study/field/"+(i+1),before:row[at-1],next:row[at+1]}};
const moduleHref=id=>"#study/field/"+(homeOf(id)+1)+"/"+id;
window.topicOfLesson=(id,n)=>{
 const i=openTopic>=0&&topicGroups(openTopic).some(g=>g[2].includes(id+"."+n))?openTopic:homeOf(id);
 return i<0?null:{href:"#study/field/"+(i+1),name:fields[i][0],module:moduleHref(id)};
};
// The groups of lessons on a topic page: its own modules first, then single lessons from other modules.
// A lesson that the study guide or the search names for the topic is always in the list.
function topicGroups(i){
 const [home,also]=topicModules[i];
 const named=[also,...(studySteps[i]||[]).map(step=>step[0]),...subjectInfo[i][3].map(row=>row[0].replace("-","."))].join(" ").split(" ");
 const groups=home.map(id=>{const [,name,rows]=outline5.find(m=>m[0]===id);return [id,name,rows.map(([n])=>id+"."+n)]});
 const others=home.length?outline5.flatMap(([id,,rows])=>home.includes(id)?[]:rows.map(([n])=>id+"."+n)).filter(key=>named.includes(key)):[...new Set(named)];
 if(others.length)groups.push([0,"From other modules",others]);
 return groups;
}
const doneIn=keys=>{const done=AD.getProgress().lessons;return keys.filter(key=>done["m"+key.replace(".","l")]===true)};
const countOf=keys=>{const done=doneIn(keys).length;return keys.length+" lessons"+(done?" · "+done+" done":"")};
function lessonRows(keys,named){
 const done=doneIn(keys);
 return '<div class="lesson-rows">'+keys.map(key=>'<a href="#module-'+key.replace(".","/lesson-")+'"><small>'+lessonNo(key)+'</small><span>'+pickRow5(key).row[1]+(named?'<small>'+pickRow5(key).mod[1]+'</small>':"")+'</span>'+(done.includes(key)?'<span class="done-index" aria-label="Complete">✓</span>':"")+'</a>').join("")+'</div>';
}
// The order of the tiles in Learn. The index of a topic is its address, so a new topic goes to the end of library and to its place here.
const tileOrder=[[0,1,2,3,4,5],[6,20,7,8,9,10,11],[12,13,14,15,16,17,18,19]];
const roleNames=["Hardware integration","Protection & control","Transmission planning"];
const glyphs=[
 "M18 5c-1-3-5-3-6 1l-3 12c-1 4-5 4-6 1m3-9h12m-3 4 6 7m0-7-6 7",
 "M1 12h3l2-5 3 10 3-10 3 10 3-10 2 5h3",
 paths.wave,"M2 12c2-11 18-11 20 0S4 23 2 12ZM12 3v18M8 3c-5 5-5 13 0 18M16 3c5 5 5 13 0 18",
 "M1 12h6m10 0h6M7 5v14l10-7zM17 5v14",
 "M2 4h6v8H2zM8 8h14m-4-3 4 3-4 3M17 8v11H5v-6m-2 3 2-3 2 3",
 "M2 7h5M2 17h5M7 3v18l14-9zM10 9h3m-3 6h3m-1.5-1.5v3",
 "M2 6h4m-4 12h4m0-15v18h4a9 9 0 0 0 0-18zM19 12h3",
 "M5 5h14v14H5zM8 1v4m4-4v4m4-4v4M8 19v4m4-4v4m4-4v4M1 8h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4M9 9h6v6H9z",
 "M1 18h4V6h5v12h5V6h5v12h3",
 "M11 21V12m-3-2a4 4 0 1 1 6 0M6 14a9 9 0 1 1 10 0M7 21h8",
 "M2 3h20v18H2zM5 9h5v6h7M14 7h5v4h-5zM6 17h1",
 "M13 2 4 14h7l-1 8 10-13h-8z",
 "M3 4v17m9-17v17m9-17v17M1 8h4m5 7h4m5-5h4",
 "M2 6h18v12H2zm18 4h2v4h-2M7 9v6m-3-3h6m3 0h4",
 "M8 2h8v6H8zM2 16h7v6H2zm13 0h7v6h-7zM12 8v4M5 16v-4h14v4",
 paths.labs,paths.work,
 "M2 4h20v12H2zM8 21h8m-4-5v5M9 7v6l5-3z",
 "M12 12c-2-6-9-6-9 0s7 6 9 0 9-6 9 0-7 6-9 0",
 "M4 9h4l6-5v16l-6-5H4zM17 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"
];
const prompts=[["How do phase and geometry determine where a signal crosses a threshold?","Which board pairings would a pilot test miss?","How does a differential equation predict capacitor voltage after a step?","How does a change of coordinates reveal the direction of an error or current?","When will a worst-case budget differ from a statistical estimate?"],[],["How can a filter change phase while passing almost the full amplitude?","What can the response to a short pulse tell you about an arbitrary input?","Which unwanted frequencies could alias into a sensor measurement?"],["Where does a capacitor store energy?","How does a changing magnetic flux induce voltage in a loop?","When should a wire be treated as a transmission line?"],["Why do electrons and holes move when a voltage is applied?","What changes in a diode as temperature rises?","How do gate drive and base drive differ?"],["How does negative feedback change sensitivity to gain variation?","How do pole locations, root locus and phase margin relate to ringing?","How does actuator saturation affect a PID loop?"],["How do you choose a bias point with sufficient output swing?","What sets closed-loop gain and usable bandwidth?","What noise could a filter remove before the ADC?"],["How can two instruments assign different meanings to the same byte?","When can a truth table miss a logic glitch?","How do you program a voter and count events without missing an overlap?","Why can delaying a clock help one constraint and hurt another?","How do a few lines of code turn into a list of gates?","How does a gate from the netlist become shapes on a chip?"],["After reset, what must happen before a register write becomes a voltage change at a pin?","How can a timer toggle a pin while the CPU is busy handling a serial interrupt?","How do you find the address and the data in a recording of two wires?","Which work belongs in an interrupt handler? How would you bound latency and recover from a stalled task?"],["Which path carries inductor current when the switch opens?","How do inductance and feedback affect a load transient?","Can a converter meet its voltage limit and still overheat?"],["How much of an incident wave reflects at a mismatched load?","Which stage has the greatest effect on receiver noise?","Where can an interfering tone enter the signal chain?"],["How would you locate a missing return path?","Does a rail droop come from the load, layout or probe?","Which measurements establish whether a board is ready to ship?"],["How do you convert MW and power factor to line current?","Which protection zone should clear a fault, and what provides backup?","After a line outage, which loading or voltage constraint binds first?"],["How do you tell a failed sensor from a frozen display?","What should happen after power returns in the middle of a sequence?","How can you verify the source and age of a remote indication?"],["How does a small current-sensor offset affect charge estimates?","What could make one cell appear weak under load?","Why might a plant deliver less power than the dispatch request?"],["How do you turn a customer need into a measurable requirement?","What happens when two subsystems assume different startup delays?","Which tests verify a requirement and which validate a use case?"],["Can the probe change the behavior you are measuring?","Does a passing measurement still pass after uncertainty is included?","What evidence would rule out your preferred explanation?"],["Which environment creates the tightest design constraint?","Where can a shared supply defeat redundant channels?","How should a proposed component change affect the qualification plan?"],["How many bits per second does a 1080p picture need on the cable?","On which wires does a TV tell the console what it can show?","Why can two HDMI 2.1 devices stop at 60 pictures per second?"],["What happens to the curve of Chua’s circuit when its resistor is turned down?","Why can nobody predict the voltage of a chaotic circuit for long?","How can op-amps make a resistor that gives energy?","How can you measure 10 nV under noise that is 158 times as large?","How does a metal detector tell a nickel from a quarter?"],["How does a microphone signal of a few millivolts get strong enough for a loudspeaker?","Why can a crossover for 8 Ω miss with a speaker that says 8 Ω?","Where do new tones and hum in an audio signal come from?","How do the circuits of a synthesizer make a note and shape its sound?","How can a box play a tune by itself, and how can a pedal repeat it?","How does a wah pedal sweep one peak, and how does a phaser make moving gaps?","Why does warmth shift a germanium fuzz’s harmonics and a synthesizer’s pitch?"]],relatedPaths=[["related-2","role-chip"],["related-0","role-test"],["role-rf","role-firm"],["role-rf","related-0"],["role-chip","role-power"],["role-automation","role-power"],["role-fae","related-0"],["role-chip","role-firm"],["role-firm","role-ev"],["role-power","role-bms"],["role-rf","role-air"],["related-0","role-server"],["related-1","related-2","role-field"],["role-automation","related-1"],["role-bms","role-store"],["role-sys","related-0"],["role-test","role-fae"],["role-air","role-ev"],["role-firm","related-0"],["role-test","related-0"],["route-audio","route-music","route-instrument"]];
glyphs.forEach((d,i)=>paths["g"+i]=d);
const ink=["var(--a)","var(--b)","var(--ok)","var(--reference)"];
function tile(i){
 const meta=subjectInfo[i];
 return btn("field-"+i,'<span class="emblem" style="color:'+ink[([1,6,2,5,12,8].includes(i)?[1,6,2,5,12,8].indexOf(i):i)%4]+'">'+ico("g"+i)+'</span><span><b>'+fields[i][0]+'</b><small>'+meta[0]+'</small><small class="lesson-count">'+countOf(topicGroups(i).flatMap(g=>g[2]))+'</small></span>'+ico("next"),"field");
}
const trail=(act,tag,cur)=>'<div class="etrail">'+btn("learn","Learn")+ico("next")+(act?btn(act,tag)+ico("next"):"")+'<b>'+cur+'</b></div>';
function home(){
 const row=(href,icon,name,text)=>'<a class="field" href="'+href+'"><span class="emblem">'+ico(icon)+'</span><span><b>'+name+'</b><small>'+text+'</small></span>'+ico("next")+'</a>';
 const start='<div class="fields starts">'+row("#module-33/lesson-0","learn","First Circuits","Seven questions show which of the nine beginner lessons you need")+row("#path","courses","Learning path",LEARNING_PATH.total()+" steps in four semesters, starting with First Circuits")+'</div>';
 const [newest,newestName]=outline5.reduce((a,b)=>b[0]>a[0]?b:a);
 const views=modes("browse-",[fields.length+" topics",outline5.length+" modules"],state.byModule);
 return title("Learn")+'<p>'+(state.byModule===1?"Open a module to see its lessons. The module numbers are not a reading order.":"Pick a topic. Some lessons belong to more than one.")+'</p><p class="newest">The newest module is <a href="'+moduleHref(newest)+'">'+newestName+'</a>.</p>'+start+views+(state.byModule===1?moduleList():topicList());
}
function moduleList(){
 return '<div class="unitWrap module-set">'+outline5.map(([id,name,rows])=>{
  const keys=rows.map(([n])=>id+"."+n);
  return '<details name="learn-modules"><summary><small>'+id+'</small> '+name+'<span class="lesson-count">'+countOf(keys)+'</span></summary>'+lessonRows(keys)+'</details>';
 }).join("")+'</div>';
}
function topicList(){
 return ["Foundations","Electronics","Industry & practice"].map((name,g)=>'<section class="dest"><div class="erow eapart"><h2>'+name+'</h2></div><div class="fields">'+tileOrder[g].map(tile).join("")+'</div></section>').join("");
}
// Keep destinations beside the question. The longer catalog below is optional.
const studySteps={
 0:[
  ["31.1 31.2 31.4","A phase shift moves the crossing in time. Compare the same threshold on the rising and falling halves of a sine wave."],
  ["31.3","Testing every board against the pilot boards misses all pairs made of two other boards. For eight boards with two pilots, the other six form 15 untested pairs."],
  ["31.5 31.6","The resistor current sets how fast the capacitor charges. As its voltage approaches the source voltage, that current falls."],
  ["31.7 31.8","Resolve a vector along each axis. The component perpendicular to a surface tells you how much crosses it."],
  ["31.9 31.18 11.15","A worst case puts every error at its most damaging limit. A statistical estimate also depends on how often errors occur together."]],
 2:[
  ["31.1 31.2 3.3","A pole can shift a sine wave in time well before its amplitude drops appreciably. Compare phase and gain below the corner."],
  ["31.17 31.13 31.14","For a linear system that does not change with time, add delayed copies of the impulse response. Each input sample sets the weight of one copy."],
  ["17.2 17.9 31.16","Tones separated by the sample rate can give identical samples. Filter unwanted tones before sampling."]],
 3:[
  ["31.11 31.8","The electric field between the plates stores energy. Widening the gap at fixed voltage weakens the field."],
  ["31.20 31.22","Induced voltage depends on how fast the flux linking the turns changes. Reverse the change and the voltage reverses."],
  ["21.6 30.1 31.15","Compare the travel time along a trace with the edge time. A reflection can return after the driver has already changed state."]],
 4:[
  ["4.4","An electric field pushes a positive charge along the field and a negative charge against it. A hole is a missing electron that behaves like a positive charge."],
  ["4.1 4.2","At fixed forward current, a typical silicon junction needs less voltage as it warms. Holding voltage fixed instead can increase the current."],
  ["5.1 6.1 6.8","A conducting bipolar transistor draws base current. A MOSFET gate needs charge to switch even when its steady current is tiny."]],
 5:[
  ["3.1 3.3 3.14","When the loop gain is large and feedback opposes the error, a change in amplifier gain has less effect on the overall gain."],
  ["3.4 3.9 3.10","Follow the closed loop poles as gain increases. A dominant complex pair close to the imaginary axis can make ringing last longer."],
  ["3.15 3.13 26.8","At the actuator limit, the integral term can keep growing even though the output cannot. Check how long recovery takes."]],
 6:[
  ["5.6 6.8","Check the voltage available in each direction from the bias point. The smaller margin limits a clean sine wave."],
  ["1.2 1.4 3.1","The feedback network sets the ideal gain. Finite amplifier bandwidth limits how closely the output follows it."],
  ["2.3 2.16 17.9","A filter ahead of the converter can attenuate noise that would otherwise fold into the signal band."]],
 7:[
  ["32.1 32.2","First agree on the sign bit and the binary point. The same bits can represent different numbers."],
  ["32.3 32.4","A truth table lists settled values. Unequal delays can produce a brief pulse between them."],
  ["32.5 32.6 32.7 32.29 32.30","A majority voter outputs 1 when at least two of its three inputs are 1. For the sequence detector, keep the part of a completed pattern that can also start the next match. Test two overlapping patterns."],
  ["32.8 9.10","A later capture edge gives the old data more time to arrive. It also gives the next data more opportunity to arrive too early."],
  ["34.1 34.2 34.3 34.4 34.5","The code says which value each register takes at the clock edge. A synthesis tool picks gates that work out the same values. The netlist is the list of these gates and of every connection between them."],
  ["34.6 34.7 34.8","A NAND gate is four transistors, two PMOS in parallel and two NMOS in series. On the chip, each of them is a place where a conducting strip crosses an area of silicon. The strip switches the current under it on and off. Almost all finished gates have the same height, so they fit together in rows."]],
 8:[
  ["32.22 32.19 19.4 32.32","Check reset, peripheral clock, pin function and output enable before blaming the write to the data register."],
  ["9.13 20.1 20.2 32.33","A timer can drive the pin from a hardware compare event. The processor can handle a bus transfer while the timer keeps counting."],
  ["20.14 20.15 20.16 20.17 20.18 20.19 20.20 20.21 20.22","Look for a wire with a steady rhythm first. That is the clock. UART and CAN have no clock wire, but there the shortest pulse usually lasts one bit, so it tells you the bit rate. On I2C, read the data wire once per pulse while the clock is high. The first seven bits after the start are the address, the eighth says read or write, and the ninth is the ACK. I3C begins the same way. On SPMI, read when the clock falls. On SWD, find the eight request bits. On JTAG, follow the states with TMS."],
  ["32.28 32.13 9.12 32.34","Keep the interrupt handler short. Include time blocked by other work in the deadline check. Service the watchdog only after the required tasks report progress so a stalled task can trigger a reset."]],
 9:[
  ["13.2 13.3 13.6","Trace a buck converter during the off interval. The inductor still drives the load through the diode or the lower switch."],
  ["13.7 14.14 14.15 25.16","The voltage across the inductor sets the slope of its current. The capacitor supplies the difference while the regulator reacts."],
  ["25.20 13.11 24.7","A correct output voltage can hide excessive loss. Estimate junction temperature at the highest sustained load."]],
 10:[
  ["21.6 21.1","For a resistive load R on a line with real impedance Z₀, the voltage reflection coefficient is (R − Z₀) / (R + Z₀). Square it to find the fraction of incident power reflected."],
  ["21.7 21.2","Gain ahead of a noisy stage reduces its contribution to input noise. Check what a loss before the first amplifier costs."],
  ["21.10 21.4 21.17","Two frequencies can mix to the same intermediate frequency. Check which one must be rejected before the mixer."]],
 11:[
  ["29.1 10.3 29.3 29.13","Follow the current back to its source. A gap in the reference plane can force a fast return current to take a longer path."],
  ["14.1 24.12 30.3","Measure at the load and the regulator with short probe returns. Compare both traces against the same load step."],
  ["23.1 24.10 24.13 29.14","Check supply order, reset and clocks before decoding traffic. Record the operating conditions and the margin to each limit."]],
 12:[
  ["27.0 27.1","For a balanced sinusoidal load, divide total MW by power factor to get MVA. Divide that by √3 times the RMS voltage between lines in kV to get line current in kA."],
  ["27.4 27.7 27.8 27.9 27.23","Mark the fault relative to the current transformers. Check the intended trip first, then what operates if the breaker fails."],
  ["27.5 27.22","Solve the outage case again. Compare each surviving branch against its rating and each bus voltage against its allowed range."]],
 13:[
  ["25.12 23.4","Compare the loop current at the input with the displayed value and its time stamp. A stale value can look perfectly plausible."],
  ["32.9 32.7","Trace the first scan after restart. Check which states persist and which permissions must be established again."],
  ["27.24 27.23","Follow the indication from its source to the display. Compare event times, clock quality and the last successful update."]],
 14:[
  ["15.5 15.1","A constant measurement error accumulates with time when the gauge counts charge. Estimate the drift over one discharge."],
  ["15.2 15.3 15.6","Compare voltages with and without load. A resistive connection can make a healthy cell look weak."],
  ["15.7 25.2","Available energy sets a duration limit. Current, temperature and converter limits can restrict power much sooner."]],
 15:[
  ["11.16 11.4","Name the operating condition, the quantity to measure and the limit. A second team should be able to repeat the test."],
  ["23.1 23.3 14.10","Put power, reset and the first transaction on one timeline. Check the earliest request against the latest ready time."],
  ["11.16 10.13 24.10","Verification checks a stated requirement. Validation asks whether the assembled system works for the intended user."]],
 16:[
  ["10.1 10.5 24.11","Probe capacitance loads a fast node. Compare the same edge with a shorter return and a lower capacitance probe."],
  ["31.4 11.15 31.9 31.18","Compare both ends of the measurement interval with the specification. An interval that crosses the limit leaves the decision uncertain."],
  ["24.10 24.14 10.14","Choose a measurement for which two suspected causes predict different results. Write down both predictions before the test."]],
 17:[
  ["23.5 23.6 10.13","Compare a vehicle supply transient with interference on a patient signal. The acceptable error and the test setup differ."],
  ["31.9 23.1 25.13 11.12","Trace both channels back to their supplies and returns. A shared part can disable both channels at once."],
  ["10.2 10.13 11.16","Identify which operating limits and interfaces changed. Repeat the affected tests and record why the remaining evidence still applies."]],
 18:[
  ["35.1","Count the border and the two extra bits of the code as well. 2200 × 1125 positions, 60 times per second and 30 bits each make 4.455 Gbit/s."],
  ["35.1 20.17","The TV answers on SCL and SDA, a slow I2C bus. The console calls address 0x50 and reads a list called EDID."],
  ["35.2","Work out the rate of the picture first. Then compare it with the limits of the console, the cable and the TV. The picture has to fit the lowest one."]],
 19:[
  ["38.1","A dot becomes one loop. Then the curve needs two turns to close, then four. At 1,838 Ω it stops repeating, and below 1,799 Ω it goes around two centers."],
  ["38.1","A small gap between two runs grows by a factor in each turn. Knowing the start 1,000 times better gives only about 6 ms more."],
  ["38.1","Each op-amp makes its output higher than the voltage at the terminal. So the current through the resistor between them flows out. The energy comes from the batteries."],
  ["38.2","Multiply the input by a reference with the frequency of the signal, then average. Noise at other frequencies averages out. With T = 25 s, only 0.5 nV of noise is left."],
  ["38.3","The field of a coil drives a current in the metal, and the current answers late. The delay is an angle, and depth alone does not change it. A gold ring can share its angle with a coin."]],
 20:[
  ["28.3 16.3 16.1 16.8","It takes several stages. A quiet preamplifier comes first, because its own noise is amplified by all the others. The volume control follows. At the end, a power amplifier supplies the current for the loudspeaker."],
  ["16.15 16.16 16.7 2.3","A crossover is the filter that sends the low notes to the large speaker of a box and the high notes to the small one. The impedance of a speaker changes with the frequency. A large speaker for 8 Ω can have 28 Ω at 36 Hz and 24 Ω at 10,000 Hz. The filter then shares the voltage differently than planned."],
  ["16.17 16.11 16.12 16.14","A stage that cuts off the top of the wave adds harmonics, tones at multiples of its frequency. A guitar pedal does this on purpose. Hum often comes from a current that flows around a loop of cables. On a balanced line, the hum reaches both signal wires alike, so it cancels when the receiver subtracts one from the other."],
  ["39.1 39.2 39.3 39.4","A steady current fills a capacitor, a switch empties it, and this repeats. The size of the current sets the note. A filter then takes harmonics away. The voltage of another capacitor makes each note rise and fade. A slow wave can move the pitch or the loudness up and down."],
  ["39.5 39.6","A clock ticks, and at each tick a counter switches to the next knob. Each knob holds one note as a voltage. For an echo, a long chain of capacitors passes the sound on, so it comes out late. A part of it goes back to the start and makes the next echo."],
  ["39.7 39.8","In a wah pedal, an inverting amplifier drives the far side of a 10 nF capacitor so it acts up to 30 times larger and sweeps one resonant peak across the guitar. In a phaser, four all-pass stages keep every frequency at full height while shifting its phase. Mixing that shifted wave with the dry guitar cancels frequencies that arrive upside down, carving moving gaps."],
  ["39.9 39.10","Warming a two-transistor germanium fuzz raises junction leakage and pulls its resting output voltage toward 0 V, changing how lopsided the clipping sounds. In a 1 V/oct synthesizer, warming raises thermal voltage VT = kT/q and shrinks every octave by 39 cents per 10 °C unless a tempco resistor tracks VT."]]
};
function studyLink(key){
 const [mod,n]=key.split(".").map(Number),lesson=CURRICULUM.getLesson(mod,n);
 return '<a class="chapter-link study-link" href="#module-'+mod+'/lesson-'+n+'"><span>'+lessonNo(key)+' · '+caseText(lesson.title)+'</span>'+ico("link")+'<small>'+caseText(lesson.description)+'</small></a>';
}
function driftGuide(){
 return '<figure class="drift-guide"><svg viewBox="0 0 320 120" role="img" aria-label="The field points right. Holes drift right and electrons drift left.">'+
 '<g fill="currentColor" font-size="14"><text x="12" y="24">Electric field</text><text x="12" y="64">Holes (+)</text><text x="12" y="104">Electrons (−)</text></g>'+
 '<g stroke="currentColor" fill="none" stroke-width="2.5" stroke-linejoin="round"><path d="M125 19H303m-9-7 9 7-9 7"/>'+
 '<path stroke="var(--a)" d="M125 59H303m-9-7 9 7-9 7"/><path stroke="var(--ok)" d="M303 99H125m9-7-9 7 9 7"/></g></svg>'+
 '<figcaption>Drift in a uniform field. The arrows show direction only.</figcaption></figure>';
}
function subjectOrder(i,info){
 const shortcuts=[["topic-power","Three-phase power"],["topic-ct","Current transformer ratio"],["case-2","Try a line outage case"]];
 return '<div class="unitWrap subject-steps">'+info[2].map((topic,j)=>{
  const [keys,answer]=studySteps[i][j];
  return '<details'+(j===0?' open':'')+'><summary><small>0'+(j+1)+'</small>'+topic+'</summary><p><b>'+prompts[i][j]+'</b></p><p>'+answer+'</p>'+
   (i===4&&j===0?driftGuide():"")+'<div class="unit-links">'+keys.split(" ").map(studyLink).join("")+'</div>'+
   (i===12?go(...shortcuts[j]):"")+'</details>';
 }).join("")+'</div>';
}
function subjectPage(){
 const i=state.field,[name,topics,goal]=fields[i],info=subjectInfo[i];
 openTopic=i;
 const routes={"load-bode":"Explore the Bode plot","topic-tau":"Look up the RC time constant","topic-cap":"Look up capacitor impedance","topic-ohm":"Look up Ohm’s law","project-0":"Board release project","project-2":"Campus load project","case-0":"Try a validation interview","case-1":"Try a protection interview"};
 const nextPaths=relatedPaths[i].map(dest=>{const [type,id]=dest.split("-");const text=type==="role"?extraRoles.find(t=>t[0]===id)[1]:type==="route"?roleFor(id).name:roleNames[id];return list(dest,text,"")}).join("");
 let order=i===1?"":subjectOrder(i,info);
 if(i===1)order='<div class="eunit"><span class="eunit-n">01</span><div><a class="elink" href="#module-33/lesson-0">First Circuits'+ico("link")+'</a><span class="enote">Nine beginner lessons · Seven questions show which ones you need</span></div></div>'+[["basics","Voltage and current","Guided lab · Ohm’s law and a practice question"],["33.7","Voltage dividers","Lesson 33-7 · How two resistors make a smaller voltage"],["31.2","Capacitor impedance","Lesson 31-2 · Complex gain and phasors"],["31.6","RC time constant","Lesson 31-6 · Differential equations and settling time"],["lesson","RC low-pass filter","Guided lab · Derivation, example and practice"]].map(([to,t,desc],j)=>'<div class="eunit"><span class="eunit-n">0'+(j+2)+'</span><div>'+(to.includes(".")?'<a class="elink" href="#module-'+to.replace(".","/lesson-")+'">'+t+ico("link")+'</a>':go(to,t))+'<span class="enote">'+desc+'</span></div></div>').join("");
 const prereq=["31.1","33.3","31.2","31.8","field-1","31.6","field-1","basics","32.1","6.1","31.15","19.1","ac","32.2","basics","11.16","field-1","19.1","20.14","9.1","31.2"][i];
 const before=[0,1,15].includes(i)?"":'<div class="erule eshort"><div class="mini">Optional review</div>'+(prereq.includes(".")?'<p>'+info[1]+'</p>'+chapter(prereq):go(prereq,info[1]))+'</div>';
 const path=roleFor(state.review);
 const context=path?'<div class="backstudy">'+go("route-"+path.id,path.name)+go("study-"+path.id,"Continue to lesson")+'</div>':"";
 const examples=Object.keys(units).filter(k=>units[k][16]===i);
 if([1,2,5,6,10].includes(i))examples.unshift("rc");
 if(i===17)examples.push("aircraft","marine","thermal");
 if(i===11)examples.push("droop","limit");
 if(i===8||i===15)examples.push("timing","event");
 const activities=examples.length?'<section class="path-section"><h3>Guided labs</h3><div class="practice-list">'+examples.map(k=>moduleLink(k,path?.unit===k?"study-"+path.id:"lessonunit-"+k)).join("")+'</div></section>':"";
 // A closing task stays only where its button leads to a place to do it.
 const target=goal?'<div class="goal eshort"><p>'+goal+'</p>'+(i===4?chapter("4.4"):btn(info[4],routes[info[4]]+ico("link"),"eprimary"))+'</div>':"";
 const related=i===12?compareLink()+'<div class="elist">'+list("related-1",roleNames[1],"Investigate a trip · Faults and relay logic")+list("related-2",roleNames[2],"Check capacity · Phasors and AC power flow")+list("role-field",extraRoles.find(t=>t[0]==="field")[1],"Verify power delivery · Drawings and test plans")+'</div>':'<div class="elist">'+nextPaths+'</div>';
 const groups=topicGroups(i),jump=(to,text)=>btn("jump-"+to,text,"elink");
 const head='<div class="topic-head"><b>'+countOf(groups.flatMap(g=>g[2]))+'</b>'+jump("guide","Where to start")+'</div>'+
 (groups.length>2?'<nav class="topic-jumps" aria-label="Modules of this topic">'+groups.map(([id,label,keys])=>jump(id,label)).join("")+'</nav>':"");
 const lessons=groups.map(([id,label,keys],g)=>'<section class="lesson-group" data-group="'+id+'">'+(id||groups.length>1?'<h2 tabindex="-1">'+label+'</h2>':"")+(groups.length>1?'<p>'+(id?"Module "+id+" · ":"")+countOf(keys)+'</p>':"")+lessonRows(keys,!id)+(groups.length>2&&g?jump("top","Back to the top"):"")+'</section>').join("");
 return trail("","",name)+title(name)+'<p>'+topics.replace("see Analog electronics",'see <a href="#study/field/7">Analog electronics</a>').replace("Audio has",'<a href="#study/field/21">Audio</a> has')+'</p>'+context+head+(topicModules[i][0].length?"":'<p class="note18">Listed in reading order, so the numbers jump.</p>')+lessons+'<section class="lesson-group" data-group="guide"><h2 tabindex="-1">Where to start</h2></section>'+before+order+([6,10,4].includes(i)?btn("tuned",ico("wave")+"Single-tuned MOSFET amplifier · Design lab"+ico("link"),"lab-launch"):"")+([1,2,6,10,11,16].includes(i)?'<div>'+go("scope","Oscilloscope techniques")+'</div>':"")+activities+target+'<div class="eshort"><h3>Related career paths</h3>'+related+'</div>'+foot(back("learn","All topics"),go("paths","All career paths"));
}

const disciplines={
 silicon:["Silicon engineering","Post-silicon validation, chip design and test",8],
 grid:["Power systems","Grid planning, protection and operations",12],
 conversion:["Power electronics","Converters, motor drives and power integrity",9],
 hardware:["Hardware engineering","Integration, board design and validation",11],
 control:["Controls & automation","Feedback, automation and robotics",5],
 embedded:["Embedded & digital","Firmware, timing and digital interfaces",7],
 battery:["Batteries & storage","Cells, packs and energy management",14],
 radio:["RF & communications","Radios, antennas and signal chains",10],
 system:["Systems & test","Requirements, test and reliability",15]
};
const industries={
 flight:["Aerospace","Aircraft power, avionics and actuation",17],
 sea:["Marine & offshore","Shipboard power, drives and automation",12],
 car:["Automotive","Traction, charging and vehicle electronics",9],
 space:["Space","Spacecraft power, radios and avionics",10],
 semi:["Semiconductors","From architecture to production test",8],
 utility:["Energy & utilities","Grid studies, storage and renewables",12],
 compute:["Computing & AI","Servers, silicon and data centers",11],
 consumer:["Consumer electronics","Devices, power delivery and wireless",14],
 factory:["Industrial automation","Drives, controls and instrumentation",13],
 rail:["Rail","Traction, braking and auxiliaries",9],
 med:["Medical devices","Sensing, power and verification",6],
 telecom:["Telecommunications","RF links and network infrastructure",10]
};
const variants={
 t0:["hardware","compute consumer flight space car med","droop"],t1:["grid","utility sea factory","event"],t2:["grid","utility","grid"],
 test:["system","compute consumer med flight car","limit"],sys:["system","flight space car sea med","limit"],field:["grid","compute","grid"],
 automation:["control","factory sea rail","event"],store:["battery","utility","energy"],bms:["battery","car sea flight consumer med","energy"],
 ev:["embedded","car","event"],air:["system","flight","aircraft"],power:["conversion","consumer compute factory med telecom","droop"],firm:["embedded","consumer compute flight med space factory car","timer"],
 chip:["silicon","semi compute","timing"],rf:["radio","telecom consumer med space","rc"],fae:["system","semi factory","limit"],server:["hardware","compute","droop"]
};
const clusters={silicon:"Architecture & design",grid:"Network studies",conversion:"Converter design",system:"Systems & assurance",hardware:"Integration",embedded:"Embedded systems",control:"Automation",battery:"Storage",radio:"RF engineering"};
const catalog=[];
function addPath(id,name,summary,task,discipline,ind,unit,cluster,question,explain){
 catalog.push({id,name,summary,task,discipline,ind:ind.split(" "),unit,cluster:cluster||clusters[discipline],question,explain});
}
tracks.forEach((v,i)=>addPath("t"+i,v[1],v[2],v[12],...variants["t"+i],i===1?"Protection, substations & lines":null,v[7],v[8]));
extraRoles.forEach(v=>addPath(v[0],v[1],v[2],v[5],...variants[v[0]],v[0]==="field"?"Facilities":null,v[6],v[7]));
function group(discipline,cluster,rows){
 for(const [id,n,ind,u,desc,task,ask,answer] of rows)addPath(id,n,desc,task,discipline,ind,u,cluster,ask,answer);
}
group("silicon","Post-silicon validation",[
 ["bring","SoC bring-up & functional validation","semi compute consumer","timing","Trace reset, boot firmware and register state on first silicon.","Turn an intermittent cold boot into a reproducible regression with a passing control.","A fault stays with the board when packages are swapped. What would you compare?","Check supply and reset traces, clock startup, straps and firmware versions before attributing the issue to silicon."],
 ["perf","Power & performance validation","semi compute consumer","chip","Characterize voltage, clock frequency and workload limits on a real chip.","Build a voltage–frequency pass map and defend a follow-up test across samples and temperatures.","A heavy workload fails at the same clock as a passing light workload. What changed?","Activity can change rail droop and temperature. Compare synchronized voltage, clock and thermal evidence under controlled conditions."],
 ["memory","DDR & memory validation","semi compute consumer","timing","Explore training failures, data patterns and timing margin.","Compare two training logs and isolate the failing board, channel or device.","Why might only one lane fail?","Compare the lane routing, training result and error pattern. Change one variable before repeating."],
 ["io","PCIe & high-speed I/O validation","semi compute telecom","timing","Separate link training, channel loss and firmware effects.","Build a lane-by-lane reproduction matrix for a speed downgrade.","What does a clean run at a lower rate tell you?","It suggests a rate-dependent condition. Check signal integrity and negotiation logs to separate causes."],
 ["mixed","Analog & mixed-signal IC validation","semi consumer med","rc","Measure bandwidth, noise, linearity and bench uncertainty.","Reconcile a bench sweep with the expected response and fixture impedance.","What moves the measured corner?","Consider source impedance, load, tolerances and probe capacitance. Check each against a known reference."],
 ["pmic","Power management IC validation","semi compute consumer car","droop","Test regulator sequencing and response to load steps.","Write an automated transient test plan with scope captures, limits and a retest rule.","What separates a probe artifact from real rail droop?","Compare a second verified measurement path at the specified sense point with equivalent bandwidth."]
]);
group("silicon","Architecture & design",[
 ["rtl","CPU, GPU & RTL design","semi compute","timing","Translate an architecture into clocked logic.","Specify a pipelined datapath and identify its limiting stage."],
 ["analog","Analog & power IC design","semi consumer car","droop","Study transistor bias, feedback and power stage sizing.","Present a regulator design trade study across loads and operating corners."],
 ["physical","Physical design & timing","semi compute","timing","Close timing across placement, routing and operating corners.","Explain a setup violation and outline a check for unintended hold regressions."]
]);
group("silicon","Production & technology",[
 ["dft","Design for test","semi compute","timing","Plan scan, test clocks and built-in self-test.","Document fault coverage and untested logic in a sample block."],
 ["ate","ATE & production test","semi","limit","Connect bench data to automated test equipment.","Analyze tester correlation and propose a retest rule for marginal parts."],
 ["yield","Product engineering & yield","semi","limit","Trace yield excursions across lots and test stations.","Explain an apparent yield drop after a change in test setup."],
 ["fab","Devices & process integration","semi","limit","Connect process variation to electrical behavior.","Compare device distributions by wafer and identify measurement confounders."],
 ["pkg","Packaging & silicon reliability","semi compute","thermal","Relate package losses and thermal paths to stress.","Prepare a thermal margin comparison for two package options."]
]);
group("grid","Network studies",[
 ["stability","Stability & dynamics","utility","grid","Distinguish a steady loading limit from a dynamic stability question.","List the dynamic models and disturbance cases missing from a steady-state screen."],
 ["dist","Distribution planning & DER","utility","grid","Check feeder capacity and the effect of distributed energy resources (DER), such as rooftop solar. Work with transmission planning when a project adds or enlarges a substation, or when it needs a new transmission line.","Compare peak load and reverse flow cases with voltage checks."],
 ["inter","Generation & load interconnection","utility compute","grid","Evaluate a new plant or large load connection.","Write a study scope with network assumptions and affected equipment."],
 ["ops","Grid operations & modeling","utility","grid","Reconcile topology, outages and real-time limits.","Compare a dispatch case against the active network model."],
 ["ship","Shipboard power systems","sea","energy","Balance propulsion and auxiliary power on a vessel.","Prepare a generation and battery budget for two operating modes."],
 ["facility","Industrial power & power quality","factory rail sea telecom","grid","Review loading, harmonics and supply redundancy.","Mark up a one-line diagram like the one in <a href=\"#module-37/lesson-2\">Lesson 37-2</a>. Then list the harmonic and short-circuit studies that are missing. <a href=\"#module-37/lesson-3\">Lesson 37-3</a> shows what a study contains."],
 ["building","Building power","factory med telecom","energy","Size the transformer and the panels of a building from its list of loads, and draw the one-line diagram. Check that every board can handle a short circuit where it is installed. Make sure that the breakers open in the right order.","Make a list of loads for a building you know and choose its transformer as in <a href=\"#module-37/lesson-1\">Lesson 37-1</a>. Draw a one-line diagram of the building with the labels from <a href=\"#module-37/lesson-2\">Lesson 37-2</a>. Then the supplier offers a transformer with a lower impedance. Write down what you check first, and which boards and studies the change affects. <a href=\"#module-37/lesson-3\">Lesson 37-3</a> lists the programs that do this work."]
]);
group("grid","Protection, substations & lines",[
 ["sub","Substation design","utility factory","event","Choose and place the transformers, breakers and buses of a substation. Design its grounding and lightning protection.","Draw a one-line diagram and a layout of a small substation. Explain the ratings of its breakers and buses."],
 ["line","Transmission line engineering","utility","sag","Propose routes for a transmission line. Choose its wire and its poles or towers, and keep the wire high enough above the ground on a hot day.","Take the wire from Lesson 27-16 and three spans of 700, 900 and 1,100 ft. The poles hold it 80 ft above flat ground. Find the ruling span, then the sag and the ground clearance at 100 °C. Say which tension you assume at 15 °C. Then move one pole and explain what changes."],
 ["scada","Substation automation & SCADA","utility","event","Trace status from field contacts to the control room.","Check time quality, data age and point mapping for a disputed indication."]
]);
group("conversion","Converter design",[
 ["plane","Aircraft power conversion","flight","aircraft","Design and validate power conversion through aircraft bus transfers.","Document hold-up margin, input transients and missing qualification evidence for an avionics supply.","Can a capacitor energy calculation establish compliance?","It screens one operating point. Source impedance, converter limits, losses, tolerances and qualification testing still matter."],
 ["orbit","Spacecraft power electronics","space","orbit","Manage solar generation, eclipse storage and bus regulation.","Build a payload duty-cycle budget for an eclipse and explain reserve policy."],
 ["charger","Onboard charging & vehicle DC/DC","car","thermal","Relate charge power and converter loss to cooling needs.","Explain a charger derating event with a power balance and thermal assumptions."],
 ["vrm","Processor power & multiphase VRMs","compute consumer","droop","Connect a processor workload to its supply transient.","Reconcile the observed rail minimum with a first-order droop model."],
 ["usb","USB-C power delivery & charging","consumer","thermal","Check cable and converter losses across power profiles.","Prepare a charging efficiency and temperature test matrix."],
 ["inverter","Grid-connected inverters & HVDC","utility","grid","Connect converter limits to network studies.","Compare a plant model with a supplied trace and flag the need for dynamic studies."],
 ["backup","Medical power & backup supplies","med","energy","Model battery reserve and power-source transitions.","Write a synthetic backup-power verification plan with stated assumptions."]
]);
group("conversion","Motor drives & actuation",[
 ["prop","Marine propulsion drives","sea","marine","Study a propulsion step on a shared DC bus with limited source response.","Reconstruct a bus dip, compare load ramps and specify the next measurement.","Why measure both drive current and source current?","The difference sets the current drawn from storage. Synchronize measurements to distinguish a source delay from a larger load."],
 ["traction","EV traction inverters","car","thermal","Connect switching loss, cooling and torque demand.","Use a loss map to explain a thermal limit and propose a verification run."],
 ["railway","Rail traction & regenerative braking","rail","energy","Budget braking energy and storage headroom.","Compare recoverable energy to the available storage window."],
 ["vfd","Industrial motor drives","factory","thermal","Relate inverter duty cycle and loss to drive sizing.","Review a motor load cycle and document the limiting operating point."],
 ["servo","Electric aircraft actuation","flight","thermal","Estimate power and thermal margins of an actuator drive.","Check a burst-duty requirement against thermal and power assumptions."]
]);
group("hardware","Board engineering",[
 ["pcb","PCB layout, SI & power integrity","consumer compute car med telecom","droop","Follow high-current paths, return currents and interface limits.","Review stackup, decoupling placement and a measured supply disturbance."],
 ["instrument","Analog hardware & instrumentation","med factory consumer","rc","Design a sensor front end with a defined bandwidth.","Estimate loading error and compare two filter choices."],
 ["audio","Audio electronics","consumer car telecom","rc","Carry a weak signal through preamplifiers, filters and power amplifiers to a loudspeaker.","Measure a speaker box and explain why its crossover misses the plan."],
 ["music","Music electronics","consumer","rc","Design the circuits that make and shape the sound of synthesizers and guitar pedals.","Build the soft clipping stage of Lesson 16-17 with a 9 V battery and compare the top of its wave with the calculated voltage."],
 ["avionics","Spaceflight avionics integration","space","orbit","Link payload interfaces to spacecraft energy constraints.","Prepare an operating-mode and verification matrix for a payload."],
 ["emc","EMC & environmental qualification","flight car med consumer rail","limit","Separate test setup effects from genuine margin problems.","Write a repeatability study for a borderline emissions result."]
]);
group("control","Feedback & motion",[
 ["motion","Control systems & robotics","factory car flight","rc","Study poles, loop shape and sensor dynamics.","Explain how sensor lag affects an actuator loop and propose a stability check."],
 ["powercontrol","Digital power control","compute car utility","timing","Account for sampling, computation and update delays.","Budget a digital regulator control cycle."],
 ["shipauto","Marine automation","sea","event","Check alarm timing and power-management signals.","Reconcile a stale indication against a simulated source transfer."]
]);
group("embedded","Firmware & interfaces",[
 ["fpga","FPGA & digital systems","flight rail telecom factory","timing","Connect device interfaces to pipelines and timing constraints.","Present a timing budget and test plan for a streaming interface."],
 ["vehicle","Vehicle networks & diagnostics","car rail","event","Decode timestamps, counters and state changes.","Align two logs to explain an intermittent wake-up."]
]);
group("battery","Pack & cell engineering",[
 ["cell","Cell characterization","car consumer med","energy","Relate usable energy to rate and operating limits.","Compare a modeled energy budget with a cell discharge record."],
 ["hybrid","Hybrid marine storage","sea","energy","Balance auxiliary loads and battery reserves.","Estimate time at berth under a selected load and reserve policy."]
]);
group("radio","Wireless links",[
 ["antenna","Antennas & wireless integration","consumer space telecom","limit","Review the link budget, antenna loss and measurement uncertainty.","Compare two antenna configurations under controlled conditions."]
]);
group("system","Systems & assurance",[
 ["safe","Functional safety & reliability","car rail factory med","event","Trace fault detection, timing assumptions and diagnostic coverage.","Describe the evidence missing from a fault-injection test."],
 ["medical","Medical device verification","med","limit","Connect performance limits to test evidence.","Draft a traceable acceptance test for a simulated sensor channel."]
]);
const roleFor=id=>catalog.find(r=>r.id===id);
// Six course lessons for each career path, basics first. tools/test-astra-module-00.js checks them against the catalog.
const pathLessons={
 t0:"29.1 14.1 14.10 29.14 24.12 24.10",
 test:"10.5 10.1 31.9 11.15 31.18 10.13",
 sys:"11.15 11.16 11.4 19.1 11.14 10.13",
 fae:"1.7 10.2 10.5 11.3 11.16 24.10",
 server:"23.3 14.10 32.22 20.11 13.14 29.12",
 air:"29.1 22.1 23.1 11.12 29.12 10.13",
 pcb:"29.1 29.2 29.3 29.5 14.1 30.3",
 instrument:"1.2 1.5 2.2 2.3 2.16 17.9",
 audio:"16.1 2.3 16.3 16.4 16.15 16.16",
 music:"31.6 2.3 16.17 39.1 39.2 39.3",
 avionics:"11.16 23.1 20.9 11.12 29.12 10.13",
 emc:"10.8 22.5 22.6 22.3 24.8 31.18",
 safe:"11.17 9.12 11.18 31.9 11.19 11.20",
 medical:"2.2 23.6 25.25 29.4 11.17 31.9",
 chip:"32.5 32.7 32.29 32.31 9.10 32.24",
 bring:"23.3 14.10 32.8 32.22 20.10 24.10",
 perf:"6.10 32.8 11.2 10.7 30.3 31.18",
 memory:"32.8 19.8 9.7 30.1 32.12 31.9",
 io:"21.6 9.7 30.1 30.2 30.4 30.5",
 mixed:"3.3 1.4 2.16 10.1 17.10 17.16",
 pmic:"13.1 13.2 3.8 14.10 24.12 29.9",
 rtl:"32.5 32.7 32.8 32.29 32.30 32.31",
 analog:"6.2 6.9 5.11 3.6 8.2 13.1",
 physical:"6.10 32.8 9.8 9.7 9.10 30.3",
 dft:"32.2 32.5 32.8 31.3 32.10 32.24",
 ate:"10.5 11.15 31.9 31.18 17.18 32.10",
 yield:"31.9 11.15 31.18 32.10 10.12 24.10",
 fab:"4.4 4.1 6.1 6.6 6.7 31.18",
 pkg:"10.7 6.17 25.20 29.9 10.13 31.9",
 t1:"27.3 27.4 27.7 27.8 27.23 27.24",
 t2:"27.1 27.2 27.5 27.6 27.22 27.42",
 field:"27.1 27.3 27.7 27.9 27.34 27.28",
 stability:"27.1 27.2 27.5 27.6 27.38 27.22",
 dist:"27.1 27.3 27.7 27.10 27.15 27.36",
 inter:"27.1 27.2 27.3 27.4 27.5 27.22",
 ops:"27.21 27.1 27.5 27.6 27.11 27.12",
 ship:"27.0 27.1 27.25 27.39 15.7 15.1",
 facility:"27.0 27.1 27.3 27.30 27.32 27.25",
 building:"27.0 37.1 37.2 27.3 37.3 37.4",
 sub:"27.21 27.3 27.9 27.35 27.7 27.24",
 line:"27.1 27.2 27.15 27.16 27.17 27.18",
 scada:"27.9 32.9 20.5 32.11 27.23 27.24",
 power:"13.2 13.6 13.7 14.14 14.15 13.11",
 plane:"13.4 13.8 14.7 13.12 29.12 10.13",
 orbit:"15.5 15.7 15.4 13.2 25.11 29.12",
 charger:"13.8 13.4 13.9 14.15 13.13 13.11",
 vrm:"13.2 13.14 13.15 14.1 30.3 25.16",
 usb:"13.2 13.5 15.4 25.3 25.5 10.7",
 inverter:"27.1 7.12 13.7 27.5 27.6 27.22",
 backup:"15.5 15.7 15.1 15.4 13.4 23.3",
 prop:"27.1 27.6 13.16 7.12 27.25 27.39",
 traction:"6.13 6.22 7.12 27.39 27.41 13.11",
 railway:"27.37 7.12 27.39 27.41 15.7 11.17",
 vfd:"27.1 27.25 7.12 27.39 27.41 13.11",
 servo:"27.37 7.6 25.6 26.8 11.13 25.20",
 motion:"3.3 3.4 3.15 3.16 3.17 26.8",
 powercontrol:"13.2 3.4 13.7 9.13 3.13 13.14",
 automation:"25.12 32.9 32.35 32.36 3.15 3.18",
 shipauto:"25.12 32.9 20.5 20.6 32.11 27.24",
 firm:"32.22 32.32 32.28 32.33 32.34 20.1",
 fpga:"32.5 32.6 32.8 32.29 32.30 9.10",
 ev:"20.6 32.7 18.2 23.5 25.13 20.10",
 vehicle:"20.6 25.21 32.12 20.13 20.10 24.10",
 store:"27.1 15.7 15.1 15.6 27.5 27.24",
 bms:"15.5 15.7 15.1 15.2 15.3 15.6",
 cell:"15.5 15.7 15.1 15.4 15.3 31.9",
 hybrid:"27.0 15.5 15.7 15.1 15.3 15.6",
 rf:"21.6 21.1 21.7 21.8 21.9 21.10",
 antenna:"21.6 21.1 21.11 21.7 31.18 21.15"
};
// The subject behind a path. It does not follow the practice unit, which several fields share.
const pathSubject=r=>({mixed:6,analog:6,instrument:6,audio:20,music:20,pmic:9,fab:4,automation:13,shipauto:13,scada:13,medical:17})[r.id]??(r.discipline==="silicon"?7:disciplines[r.discipline][2]);
const countRoles=catalog.length;
const routeTo=id=>"route-"+id;
const units={
 timer:["Bare-metal C · Timers and pins","Generate a 1 kHz square wave","A peripheral is a hardware block controlled through registers. In this teaching model the CPU selects a pin function and configures a timer. Hardware then toggles the pin without an interrupt or a running loop.","A 1 MHz source divided by DIV advances the counter once every DIV microseconds. Counting from zero through TOP takes TOP + 1 ticks. Two toggles make a full period.","With DIV = 2 and TOP = 499, one toggle takes 2 × 500 µs. A complete cycle lasts 2 ms, so the pin produces 500 Hz.","If you double DIV and keep TOP fixed, the pin frequency…",["Doubles","Halves"],1,"Use DIV = 1. Set TOP for a 1 kHz output on pin 2.",["Clock divider",1,4,1,1,"×"],["TOP register",199,999,50,999,""],(x,y)=>[500000/(x*(y+1)),1000,2500,"Hz","Pin 2",x===1&&y===499,"One edge every "+x*(y+1)+" µs. The period is "+x*2*(y+1)+" µs."],"Why do two counter wraps make one output cycle?",["Each wrap flips the level once.","The CPU handles every other interrupt."],0,"One wrap makes the rising edge and the next makes the falling edge. The timer drives the pin directly.",8],
 dc:["Voltage and current","Measure current in a resistor","The voltage across an ideal resistor sets the current through it. Doubling resistance at the same voltage halves current.","I = V / R. Volts divided by kilohms give milliamperes.","With 3 V across 1.5 kΩ, expect 2 mA. Doubling the resistance to 3 kΩ reduces current to 1 mA.","If resistance doubles at fixed voltage, current…",["Halves","Doubles"],0,"Make the current 1 mA. Try more than one pair of settings.",["Voltage",1,6,0.5,3,"V"],["Resistance",1,4,0.5,1.5,"kΩ"],(v,r)=>[v/r,1,6,"mA","Current",Math.abs(v/r-1)<.00001,"The target is 1 mA."],"Why can two settings give the same current?",["The ratio V/R is unchanged.","The product VR is unchanged."],0,"Current depends on the ratio. Power can differ at the same current if voltage changes.",1],
 ac:["AC circuits and phasors","Read phase and real power","A sinusoid’s phasor records its size and phase. A current at −30° lags a voltage at 0° by 30°. Here both magnitudes are root mean square (RMS) values.","Single phase, sinusoidal. P = V I cos(φ), with a fixed 120 V RMS supply.","At 10 A RMS and 30° lag the apparent power is 1,200 VA. Real power is about 1,039 W.","At fixed voltage and current, increasing the lag from 0° to 60° will…",["Double real power","Halve real power"],1,"Set 10 A and find the lag that gives 600 W.",["Current",5,15,1,10,"A"],["Phase lag",0,90,5,30,"°"],(i,deg)=>[120*i*Math.cos(deg*Math.PI/180),600,1800,"W","Real power",i===10&&deg===60,"Apparent power = "+120*i+" VA."],"At fixed RMS voltage and current, which quantity stays constant?",["Real power","Apparent power"],1,"The product of the RMS magnitudes stays fixed while the cosine changes.",12],
 chip:["Silicon voltage & frequency margins","Find a passing operating point","A shmoo plot records test outcomes across two settings. Here a synthetic workload runs at several clock frequencies and supply voltages. Each cell represents one condition.","Pass when the selected voltage meets the listed synthetic minimum for that clock. Hold workload and temperature constant.","At 2.0 GHz this example needs 800 mV. A setting of 825 mV leaves 25 mV of margin for this test.","In this sample, which change is more likely to recover a failure at a fixed clock?",["Decrease voltage","Increase voltage"],1,"At 2.4 GHz, find the lowest passing voltage in this sweep.",["Clock",1.6,2.8,0.2,2,"GHz"],["Core voltage",700,1000,25,800,"mV"],(f,v)=>{const need=chipMin(f);return [v,need,1000,"mV","Core voltage",f===2.4&&v===need,(v>=need?"Pass":"Fail")+" · "+(v-need)+" mV to the synthetic boundary."]},"Does a pass prove the point works across production?",["Yes, the test passed.","No, repeat across samples, workloads and temperatures."],1,"A sweep bounds one test under its stated conditions. Check repeatability, other workloads, voltage error and device variation.",4],
 timing:["Timing margin","Find the clock limit","A synchronous path must deliver its result before the next capturing edge. Reserve time for setup and uncertainty before comparing a path to its period.","Period in ns = 1,000 / frequency in MHz. Required time = path delay + 0.5 ns allowance. Ignore skew here.","At 200 MHz the period is 5 ns. A 4 ns path and a 0.5 ns allowance leave 0.5 ns of setup slack.","With unchanged path delay, a faster clock gives…",["Less setup slack","More setup slack"],0,"At a 3.5 ns delay, find the highest selectable clock with nonnegative setup slack.",["Clock",100,400,25,200,"MHz"],["Path delay",2,6,0.5,4,"ns"],(f,d)=>[d+0.5,1000/f,10,"ns","Required time",f===250&&d===3.5,"Setup slack = "+(1000/f-d-0.5).toFixed(2)+" ns."],"What does a zero setup margin establish?",["All timing checks pass.","This setup budget is exactly used."],1,"Hold time and other corners still require separate checks.",7],
 droop:["Load-step response","Trace a supply dip","A sudden extra load draws charge from the output capacitor until the regulator responds. Series resistance adds an immediate voltage drop.","Dip = ΔI × (R + Δt / C). Use 2 mΩ and a 1.2 µs response delay. Ignore inductance and subsequent recovery.","A 10 A step on 500 µF gives 20 mV of series drop plus 24 mV of capacitor discharge. A 1.000 V rail reaches 0.956 V.","At the same current step, more capacitance changes which part?",["Only the initial resistive drop","The discharge slope"],1,"Set a 15 A step. Find the smallest available capacitance that keeps the dip at or below 50 mV.",["Current step",5,20,1,10,"A"],["Capacitance",200,1400,100,500,"µF"],(i,c)=>[i*(2+1200/c),50,160,"mV","Voltage dip",i===15&&c===900,"Minimum rail = "+(1-i*(2+1200/c)/1000).toFixed(3)+" V."],"What remains as capacitance becomes very large?",["The series drop","No drop at all"],0,"The initial ΔI × R term remains. Layout inductance and control behavior require a richer model.",9],
 aircraft:["Aircraft bus transfer","Check capacitor hold-up","In this illustrative avionics supply, a capacitor supplies the entire input current during a short source transfer. The bus starts at 28 V and must stay at or above 22 V in this exercise.","ΔV = I Δt / C. Use a constant 3 A discharge. A constant-power load would require a different model. Ignore series resistance, tolerances and losses.","For 2 ms and 1,500 µF, the drop is 4 V and the bus ends at 24 V.","If the transfer lasts twice as long at constant current, what happens to the voltage drop?",["It doubles","It halves"],0,"Set the gap to 4 ms and find the smallest listed capacitor that leaves at least 22 V.",["Transfer gap",1,5,0.5,2,"ms"],["Capacitance",1000,4000,250,1500,"µF"],(t,c)=>[3*t*1000/c,6,15,"V","Voltage drop",t===4&&c===2000,"End of transfer = "+(28-3*t*1000/c).toFixed(2)+" V."],"Is exactly 22 V sufficient to qualify the design?",["Yes, the nominal value is enough.","No, evaluate tolerance, source, load and real transfer behavior."],1,"At 22 V the idealized case has no reserve. This exercise cannot establish qualification.",9],
 marine:["Propulsion drive transients","Investigate a DC bus dip","A ship’s propulsion demand changes faster than its source can respond. The DC link supplies the current deficit. Compare two source delays using a 750 V starting bus.","ΔV = ΔI × Δt / C. Hold link capacitance at 20 mF and assume a constant shortfall through the delay.","A 100 A deficit for 4 ms draws 0.4 C. At 20 mF that causes a 20 V drop.","With the same shortfall, which change reduces the dip?",["A faster source response","A longer delay"],0,"Use a 150 A deficit. Find the longest listed delay that limits the drop to 30 V.",["Current deficit",50,250,25,100,"A"],["Response delay",1,8,1,6,"ms"],(i,t)=>[i*t/20,30,100,"V","DC link dip",i===150&&t===4,"Final bus = "+(750-i*t/20).toFixed(1)+" V."],"Which records would best separate a load increase from a slow source?",["Bus voltage alone","Time-aligned source and load currents"],1,"The net current drives capacitor discharge. Measure both contributions on the same clock.",9],
 thermal:["Power conversion & heat","Locate a cooling limit","Some of the electrical input becomes heat. Compare converter losses to a fixed illustrative cooling budget of 400 W at steady state.","Loss = output power × (1 / efficiency − 1). Express efficiency as a fraction. Treat it as constant at each selected point.","At 10 kW output and 96% efficiency, input is 10.417 kW and loss is about 417 W.","At fixed output power, increasing efficiency will…",["Increase heat loss","Decrease heat loss"],1,"At 15 kW output, find the lowest listed efficiency that keeps losses within 400 W.",["Output power",5,25,1,10,"kW"],["Efficiency",94,99,0.5,96,"%"],(p,e)=>{const loss=p*1000*(100/e-1);return [loss,400,1600,"W","Heat loss",p===15&&e===97.5,"Cooling margin = "+Math.round(400-loss)+" W."]},"Can this determine peak junction temperature?",["No, thermal impedance and duty cycle still matter.","Yes, efficiency alone sets it."],0,"Loss is the heat input to a thermal model. Include ambient, thermal path and operating duration.",9],
 grid:["Transmission contingency screening","Study a line outage","Two identical paths share a load equally. One is lost. Each path has a 20 MVA limit in this example. Set the demand and power factor to see the before and after cases.","Apparent power = MW / power factor. Assume equal sharing, a fixed load and no losses. This is a screening calculation.","At 24 MW and 0.96 power factor, the load is 25 MVA. Each line starts at 12.5 MVA. The survivor rises to 125% of its rating.","Can correcting power factor alone bring a 24 MW load below a single 20 MVA rating?",["Yes","No"],1,"Set power factor to 0.96 and find the highest demand the remaining line can carry.",["Demand",12,30,0.2,24,"MW"],["Power factor",0.8,1,0.01,0.96,""],(p,k)=>[p/k,20,40,"MVA","After outage",p===19.2&&k===0.96,"Before outage · "+(p/k/2).toFixed(2)+" MVA each. After · "+(5*p/k).toFixed(1)+"% of rating."],"What is missing from this screening calculation?",["Voltages, losses, controls and applicable limits","Only the case name"],0,"Validate with an appropriate network model, operating assumptions and study criteria before drawing a planning conclusion.",12],
 sag:["Sag of a power line","Keep the wire high enough","A wire hangs lower in the middle of a span than at the poles that hold it. This drop is the sag. A longer span sags more, and a wire under more tension sags less. Here the poles hold the wire 55 ft above flat ground, and it must stay at least 23 ft high.","Sag = weight × span² / (8 × tension). One foot of this wire weighs 1.094 lb, like the wire in <a href=\"#module-27/lesson-16\">Lesson 27-16</a>. The slider sets the tension of the hot wire. In the calculator of that lesson, the tension rises with the span, so a long span sags less than here.","With a span of 500 ft and a tension of 3,400 lb, the sag is 1.094 × 500² / (8 × 3,400) = 10.1 ft. With a span of 1,000 ft it is 40.2 ft.","If the span doubles and the tension stays the same, the sag becomes…",["Twice as large","Four times as large"],1,"Set the span to 1,000 ft. Find the lowest listed tension that keeps the wire at least 23 ft high.",["Span",400,1000,100,500,"ft"],["Tension",3000,6000,100,3400,"lb"],(s,t)=>{const sag=Math.round(1.094*s*s/(8*t)*10)/10;return [sag,32,50,"ft","Sag",s===1000&&t===4300,"Height above the ground = "+(55-sag).toFixed(1)+" ft."]},"What happens to the tension when the wire cools down?",["It rises.","It falls."],0,"A cold wire is shorter and pulls harder on its poles. An engineer therefore also checks the tension on a cold day and under ice and wind.",12],
 event:["Event timestamps & indication","Reconstruct a status conflict","A controller issued a command at 0 ms. Local status changed at 60 ms. At 100 ms the remote display still reports the old state. Compare the sample time to the local status transition.","Sample time = display time − sample age. Assume synchronized clocks. An old sample cannot establish the latest state.","At 100 ms a sample aged 70 ms was captured at 30 ms, before the local change.","Does an old remote indication prove that a command failed?",["Yes","No"],1,"Find the oldest sample captured strictly after 60 ms, in steps of 5 ms.",["Sample age",0,120,5,70,"ms"],null,(age)=>[100-age,60,100,"ms","Sample time",age===35,age>40?"Captured before the local change.":age===40?"Same timestamp. Sequence unresolved.":"Captured after the local change. Check mapping and quality."],"What should be checked when a fresh sample disagrees?",["Point identity, quality, clock and source","Assume the newest display is correct"],0,"A timestamp establishes timing under the stated assumptions. It does not validate the mapping or measurement.",13],
 energy:["Usable battery energy","Budget time on battery","Only part of stored energy is available to the load. Leave a reserve and account for conversion losses.","Time = nameplate energy × usable fraction × efficiency / load power. Assume 10 kWh, 90% efficiency and constant power.","With 20% reserve and 3 kW load, the load receives 7.2 kWh and runs for 2.4 hours.","At constant power, increasing reserve will…",["Shorten runtime","Extend runtime"],0,"Keep 20% in reserve. Find the highest listed load that can run for at least 2 hours.",["Load",1,6,0.2,3,"kW"],["Reserve",0,50,5,20,"%"],(p,r)=>[9*(1-r/100)/p,2,9,"h","Runtime",p===3.6&&r===20,"Delivered energy = "+(9*(1-r/100)).toFixed(2)+" kWh."],"Which effect can reduce actual runtime?",["A lower load at fixed efficiency","Lower usable capacity in the cold"],1,"Nameplate energy can overstate available energy. Check temperature, aging and rate limits.",14],
 orbit:["Eclipse energy balance","Budget a spacecraft payload","During eclipse, solar generation falls away. A fictional spacecraft has 120 Wh available after reserve. The base load draws 100 W. Payload power is additional.","Battery draw in Wh = (base + payload) × minutes / (60 × efficiency). Use 90% conversion efficiency.","A 60 W payload running for 30 minutes draws about 88.9 Wh including the base load.","What happens to battery draw if eclipse duration doubles at the same load?",["It doubles","It remains fixed"],0,"At 36 minutes of eclipse, find the largest listed payload power within 120 Wh.",["Payload",20,160,10,60,"W"],["Eclipse",20,50,2,30,"min"],(p,t)=>[(100+p)*t/54,120,250,"Wh","Energy drawn",p===80&&t===36,"Reserve beyond this budget is excluded."],"What else must an orbital energy budget cover?",["Only payload peak power","Sunlit recharge, aging and peak load limits"],1,"An eclipse calculation alone cannot establish that the next orbit starts with enough charge.",14],
 limit:["Validation & uncertainty","Make a release decision","A supply must stay at or above 950 mV. A measured minimum has a bounded error. Use the entire interval when assessing the result.","Lowest possible value = measured minimum − error bound. This exercise assumes a hard bound and no other errors.","A reading of 952 mV with ±6 mV uncertainty bounds the result between 946 and 958 mV. It is inconclusive.","Is 952 mV with an error bound of ±6 mV a demonstrated pass?",["Yes","No"],1,"Hold the reading at 952 mV. Find the largest error bound that still guarantees at least 950 mV.",["Reading",940,970,1,952,"mV"],["Error bound",0,10,1,6,"mV"],(v,u)=>[v-u,950,970,"mV","Lower bound",v===952&&u===2,"Interval "+(v-u)+"–"+(v+u)+" mV · "+(v-u>=950?"Pass under model":v+u<950?"Below limit":"Inconclusive")],"If the interval crosses the threshold, what is the best next step?",["Reduce measurement uncertainty and repeat","Accept the center value"],0,"The interval includes both acceptable and unacceptable values. Improve the measurement before claiming a pass.",16]
};
function chipMin(f){return [725,750,800,850,900,950,1000][Math.round((f-1.6)*5)]}

function areaArt(k){
 if(k==="silicon"||k==="hardware")return art(0);
 if(k==="grid"||k==="utility")return art(2);
 if(k==="conversion"||k==="flight"||k==="sea"||k==="car"){
 const a="var(--a)",b="var(--b)",m="var(--sub)",p="var(--pane)",t="var(--tint)";
 const shape=(d,fill=t,col=a)=>'<path d="'+d+'" stroke="'+col+'" fill="'+fill+'" stroke-width="2" stroke-linejoin="round"/>';
 let v="";
 if(k==="conversion"){
 v=shape("M20 50H260V132H20Z",p,m)+line("M26 92H50M228 92H253",a,3);
 for(let x of [51,199])v+=shape("M"+x+" 67h30v50h-30z")+line("M"+(x+6)+" 74h18m-18 6h18m-18 6h18m-18 6h18m-18 6h18m-18 6h18m-18 6h18",m,1.3);
 v+=shape("M90 64h100v53H90z","var(--soft)",m);
 for(let j=0;j<9;j++){let x=96+j*10;v+=shape("M"+x+" 114l4-48q3-13 9-5l-4 53q-5 12-9 0Z","color-mix(in srgb,var(--b) 17%,var(--scope))",b)}
 for(let x of [30,250])for(let y of [59,123])v+=dot(x,y,3.8,m,p);
 v+=line("M38 43V26H88V43M202 43V26H231V43",m,1.4)+line("M92 146h97",a,1.6);
 }else if(k==="flight"){
 v='<g transform="translate(140 85) rotate(-17) scale(0.94)">'+shape("M0 -87Q10 -84 10 -54L11 -26 114 28 114 42 11 8 8 52 43 75 43 81 0 73 -43 81 -43 75 -8 52 -11 8 -114 42 -114 28 -11 -26 -10 -54Q-10 -84 0 -87Z");
 for(const s of [-1,1])v+='<g transform="scale('+s+' 1)">'+shape("M41 -19Q51 -23 58 -19V13L41 6Z",p,b)+line("M14 -10 102 32M4 -16 4 54",m,1.6)+line("M45 -12H54",b,2)+'</g>';
 v+=line("M-6 -63Q0 -68 6 -63",b,3)+'</g>';
 }else if(k==="sea"){
 v=shape("M25 92H207L225 78H262L232 122H49Z")+shape("M55 92V53H104V92M45 53V38H113V53M68 38V28H86V38",p)+line("M74 28V12M64 18H86M52 45H107M63 63H96M63 72H96",a,2.4);
 for(let j=0;j<3;j++)v+=shape("M"+(120+30*j)+" 89v-29h26v29Z",p,m);
 v+=line("M35 105H235M45 112H165",b,2);
 for(let j=0;j<2;j++)v+=line("M17 "+(134+12*j)+"q10 -6 22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0",a,1.6);
 }else{
 v=shape("M15 111L17 84Q20 76 56 70L99 41Q112 36 158 40L204 69 238 76Q261 83 263 111L247 115H27Z")+shape("M70 70L106 47H155L189 70Z",p,m)+line("M128 46V111M183 77V109M78 77V109M20 90H39M237 87H258",a,2);
 for(let x of [59,214])v+=dot(x,112,22,a,p)+dot(x,112,10,m,t);
 for(let j=0;j<8;j++)v+=shape("M"+(88+j*12)+" 101h9v11h-9z",t,b);
 v+=line("M21 136H257",m,1.4);
 }
 return '<svg aria-hidden="true" viewBox="0 0 280 173">'+v+'</svg>';
 }
 return art(1);
}
function directoryOf(id){return disciplines[id]||industries[id]}
function included(r,k){return !k||r.discipline===k||r.ind.includes(k)}
const unitName=k=>k==="rc"?"RC low-pass filter":units[k][0];
const entriesOf=k=>catalog.filter(r=>included(r,k));

const texture='<svg aria-hidden="true" focusable="false" class="glass-noise"><rect width="100%" height="100%" fill="url(#frost4)"/></svg>';
function specimen(k){
 const model=({silicon:"die",semi:"die",compute:"die",embedded:"die",hardware:"board",consumer:"board",grid:"tower",utility:"tower",conversion:"coil",factory:"coil",flight:"aircraft",space:"satellite",sea:"ship",car:"auto",rail:"rail",med:"trace",battery:"power",radio:"radio",telecom:"radio",system:"trace",control:"loop"})[k]||"board";
 const a="var(--ice)",b="var(--b)",m="var(--etch)",p="var(--deep)",w="var(--silver)",c="var(--copper)";
 const path=(d,fill="none",stroke=a,weight=1,other="")=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-linejoin="round" '+other+'/>';
 const rect=(x,y,u,v,f,col="none",r=1,weight=1)=>'<rect x="'+x+'" y="'+y+'" width="'+u+'" height="'+v+'" rx="'+r+'" fill="'+f+'" stroke="'+col+'" stroke-width="'+weight+'"/>';
 const disk=(x,y,r,color,stroke="none",weight=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+stroke+'" stroke-width="'+weight+'" fill="'+color+'"/>';
 const grad=(n,colors,x=1,y=0)=>'<linearGradient id="ee4'+n+'" x2="'+x+'" y2="'+y+'">'+colors.map((color,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+color+'"/>').join("")+'</linearGradient>';
 const fill=n=>"url(#ee4"+n+")";
 const metal=fill("metal"),titan=fill("titan"),glass=fill("glass"),shade=fill("shade"),foil=fill("foil"),die=fill("die");
 const defs='<defs>'+grad("metal",[m,w,a,w,m,p,m,a])+grad("titan",[p,m,p,m,p],1,1)+grad("glass",[m,p,p,m],1,.8)+grad("shade",[p,m,w,m,p],0,1)+grad("foil",[c,b,"var(--gold)",c,"var(--gold)",b,c])+grad("die",[p,m,p,a,m,p],.7,1)+'<pattern id="eebumps" patternUnits="userSpaceOnUse" width="10" height="10">'+disk(5,5,3.6,p)+disk(5,4.1,2.8,metal)+disk(4,3,.9,w)+'</pattern><pattern id="eepads" patternUnits="userSpaceOnUse" width="7" height="7">'+rect(1,1,4.5,4.5,foil,p,.55,.5)+'</pattern></defs>';
 let v="";
 const group=(t,x)=>'<g transform="'+t+'">'+x+'</g>';
 const aim=(x,y,r)=>disk(x,y,r,"none",m,.6)+disk(x,y,r+7,"none",m,.65)+line("M"+(x-r-18)+" "+y+'h'+(2*r+36)+' M'+x+' '+(y-r-18)+'v'+(2*r+36),m,.7,'stroke-dasharray="12 4 2 4"');
 const iso=(y,elem)=>group("matrix(1 .44 -1 .44 233 "+y+")",elem);
 if(model==="die"||model==="board"||model==="coil"){
 const slab=(y,n,depth,top,edge,accent)=>{
 const lo=233-n*2,hi=233+n*2,pl=y+2*.44*n;
 return path("M"+lo+" "+y+"v"+depth+"L233 "+(pl+depth)+" "+hi+" "+(y+depth)+"v-"+depth+"L233 "+pl+"Z",edge,p,.8)+iso(y,rect(-n,-n,n*2,n*2,top,accent,2,1.3))};
 const board=model==="board",coil=model==="coil";
 let tracks="",pads="";
 for(let j=0;j<4;j++){
 let one="";
 for(let n=-10;n<=10;n++){
 const x=5.8*n,end=n%3===0?-81:n%2===0?-77:-85;
 one+=line("M"+x+" -34V-53l"+n+" -14V"+end,n%3===0?b:a,.92)+disk(x+n,end,1.85,p,n%3===0?b:a,1);
 }
 tracks+=group("rotate("+90*j+")",one);
 pads+=group("rotate("+90*j+")",rect(-84,-86,168,14,"url(#eepads)","none",0));
 }
 if(!coil){
 v+=iso(188,rect(-88,-88,176,176,"url(#eebumps)","none",3));
 v+=slab(167,93,8,glass,titan,a)+iso(167,tracks);
 v+=iso(167,rect(-92,-92,184,184,"none",w,3,.7)+rect(-53,-53,106,106,p,m,2)+rect(-49,-49,98,98,"url(#eepads)"));
 for(const s of [-1,1]){const dx=233+s*135;v+=line("M"+dx+" 108V170",m,1,'stroke-dasharray="4 4"')+disk(dx,167,2,b)}
 v+=slab(120,69,9,glass,metal,a);
 let sub=rect(-65,-65,130,130,"none",a,2,.7)+rect(-45,-45,90,90,"url(#eepads)");
 for(let j=0;j<4;j++){
 let out="";
 for(let n=-9;n<=9;n++)out+=rect(n*5.8-2,-61,3.5,10,n%3===0?foil:metal,p,.45,.35);
 sub+=group("rotate("+90*j+")",out);
 }
 v+=iso(120,sub);
 if(!board){
 v+=slab(72,47,8,die,titan,a);
 let mask=rect(-45,-45,90,90,p,a,1,.8);
 for(let x=0;x<4;x++)for(let y=0;y<3;y++){
 let xx=-42+x*21,yy=-42+y*29;
 mask+=rect(xx,yy,19.5,27,glass,y===1?b:m,.35,.7);
 for(let n=0;n<5;n++)mask+=rect(xx+2,yy+2+n*3.1,15,2,n===0?b:a,"none",0);
 mask+=rect(xx+2,yy+19,7,6,titan,m,0,.6)+rect(xx+10,yy+19,7,6,titan,m,0,.6);
 }
 v+=iso(72,mask)+iso(72,'<g opacity=".28">'+rect(-46,-46,92,92,die)+'</g>');
 for(let s of [-1,1])v+=line("M"+(233+s*93)+" 82V120",m,1,'stroke-dasharray="3 4"');
 }else{
 v+=slab(87,36,12,glass,titan,w)+iso(87,rect(-32,-32,64,64,titan,a,1,1)+rect(-19,-19,38,38,metal,w)+disk(-27,-27,2,b));
 for(const s of [-1,1])for(let x=-4;x<=4;x++){const y=92+(x*6)*.44+(s*44)*.44;v+=group("translate("+(233+x*6-s*44)+" "+y+")",path("M0 0v9l-8 4", "none",w,2.4))}
 }
 }else{
 v+=slab(169,94,7,glass,titan,a)+iso(169,pads+rect(-65,-65,130,130,titan,m));
 for(let i=0;i<2;i++)v+=group("translate("+(118+142*i)+" "+(99+63*i)+")",path("M0 0 56 -25 56 8 0 33Z",metal,p));
 v+=group("matrix(.92 .405 -.67 .57 231 125)",rect(-110,-67,220,115,p,m,8)+rect(-117,-75,35,127,titan,w,3)+rect(82,-75,35,127,titan,w,3)+rect(-84,-53,168,91,titan,a,8));
 for(let j=0;j<14;j++)v+=group("translate("+(144+j*11.7)+" "+(85+j*5.15)+")",path("M0 44Q-12 24 16 -18Q26 -34 40 -37L52 -32Q36 -30 27 -12Q3 24 12 49Z",foil,c,1.35));
 }
 }else if(model==="aircraft"){
 v+='<g opacity=".74">'+aim(231,136,110)+line("M44 44L422 227M40 208L417 58",m,.8,'stroke-dasharray="3 4"')+'</g>';
 let aircraft="";
 for(let s of [-1,1]){
 let half=path("M-60 0L77 -154L92 -160L81 -133L12 0Z",metal,w,1.2)+path("M-39 -14L76 -146L12 -15Z",glass,a,.8);
 half+=path("M111 -6L169 -56L179 -54L142 -6Z",metal,a);
 for(let n=0;n<6;n++)half+=line("M"+(-36+n*18)+" "+(-20-n*20)+"l"+(48-6*n)+" 0",m,.9);
 half+=line("M-44 -19L74 -147 M25 -30L77 -134",b,1.7);
 half+=path("M-51 -70Q-30 -76 -5 -72L7 -66V-57L-4 -52Q-32 -47 -51 -52Z",shade,w,1)+rect(-49,-70,3,19,foil)+line("M-37 -71V-50 M-19 -72V-51",p,1.1)+path("M-4 -66L30 -63L-4 -58Z",metal,m,1);
 aircraft+=group("scale(1 "+s+")",half);
 }
 aircraft+=path("M-174 0Q-163 -17 -121 -19L68 -19Q124 -18 163 -6Q183 0 163 6Q124 18 68 19L-121 19Q-163 17 -174 0Z",shade,w,1.3);
 aircraft+=path("M-148 0L-141 -10L-129 -14L-134 0L-129 14L-141 10Z",p,m)+line("M-146 0H-130 M-138 -7L-134 -7 M-138 7L-134 7",a,1)+line("M-105 -18V18M82 -17V17 M102 -15V15",m,1);
 for(let j=0;j<24;j++)for(let s of [-1,1])aircraft+=rect(-100+j*7.2,s*13-1.5,3.8,3.2,p,a,.9,.4);
 aircraft+=path("M93 0L164 -4L180 0L164 4Z",metal,w)+line("M96 0H176",b,2.2);
 v+=group("translate(232 147) rotate(-21) scale(.96 .66)",aircraft);
 }else if(model==="tower"){
 const tower=(cx,cy,s)=>{
 let x="";
 for(let j=0;j<8;j++){
 const y=j*26,d=4+j*j*.56,h=4+(j+1)*(j+1)*.56;
 x+=path("M-"+d+" "+y+"H"+d+"L"+h+" "+(y+26)+"H-"+h+"Z",glass,m,1)+line("M-"+d+" "+y+"L"+h+" "+(y+26)+"M"+d+" "+y+"L-"+h+" "+(y+26),a,1.6);
 }
 for(let j=0;j<3;j++){const y=40+36*j,w=48+j*8;
 x+=path("M-"+w+" "+y+"L-10 "+(y-15)+"H10L"+w+" "+y+"Z",titan,w>53?a:m,1.5);
 for(let t of [-1,1])for(let z=0;z<5;z++)x+=rect(t*(w-4)-3,y+2+z*2.9,6,2,foil);
 }
 return group("translate("+cx+" "+cy+") scale("+s+")",x)};
 v+=tower(362,103,.56)+tower(145,24,1.06);
 for(let j=0;j<3;j++)for(let s of [-1,1])v+=line("M"+(145+s*(44+8*j)*1.06)+" "+(24+(56+36*j)*1.06)+"Q270 "+(198+30*j)+" "+(362+s*(44+8*j)*.56)+" "+(103+(56+36*j)*.56),s===1?b:a,1.25);
 }else{
 v+='<g opacity=".68">'+aim(232,135,104)+'</g>';
 if(["auto","ship","trace","loop","rail"].includes(model)){
 const base=areaArt(model==="auto"?"car":model==="ship"?"sea":"test").replace('viewBox="0 0 280 173"','x="44" y="19" width="376" height="232" viewBox="0 0 280 173"').replaceAll("var(--tint)",glass).replaceAll("var(--a)",a).replaceAll("var(--b)",b).replaceAll("var(--pane)",titan);
 v+=base;
 }else if(model==="power"){
 for(let j=0;j<5;j++){const x=91+55*j,y=76+11*j;
 v+=path("M"+(x-26)+" "+y+"v102a26 11 0 1 0 52 0v-102Z",metal,p)+group("translate("+x+" "+y+") scale(1 .45)",disk(0,0,26,titan,w)+disk(0,0,17,foil,c)+disk(0,0,12,metal,w))}
 }else if(model==="satellite"){
 let x=rect(-35,-39,70,78,foil,w,5)+rect(-27,-28,54,56,glass,a,4)+disk(0,0,17,metal,p)+disk(0,0,12,glass,w);
 for(const s of [-1,1]){
 x+=line("M0 0H"+s*180,m,4);
 for(let j=0;j<9;j++)for(let i=0;i<6;i++)x+=rect((s<0?-60:46)+s*j*16,i*14-41,14,12,glass,a,1,.8)}
 v+=group("translate(232 130) rotate(-18)",x);
 }else{
 for(let i=1;i<6;i++)for(let s of [-1,1])v+=group("translate(230 112) scale("+s+" 1)",path("M"+(i*20)+" -"+i*14+" q"+(i*13)+" "+i*14+" 0 "+i*28,"none",i===2?b:a,3));
 v+=disk(230,112,12,foil,w)+path("M222 141L209 221H251L238 141Z",metal,a);
 }
 }
 return '<svg class="portrait" viewBox="0 0 466 276" aria-hidden="true">'+defs+v+'</svg>';
}
function careerTiles(i){
 const data=Object.entries(i===0?disciplines:industries);
 const key=data.some(([id])=>id===state.family)?state.family:data[0][0],all=entriesOf(key),[name,desc]=directoryOf(key);
 const pos=data.findIndex(([id])=>key===id);
 const n=x=>String(x).padStart(2,"0");
 const opts=Object.entries(i===0?industries:disciplines).filter(([id])=>all.some(r=>included(r,id)));
 const filter='<label class="refine"><span>'+(i===1?"Discipline":"Industry")+'</span><select aria-label="Filter by '+(i===1?"discipline":"industry")+'" id="cross-scope"><option value="">All '+(i===1?"disciplines":"industries")+'</option>'+opts.map(([id,v])=>'<option value="'+id+'" '+(id===state.filter?"selected":"")+'>'+v[0]+'</option>').join("")+'</select>'+ico("next")+'</label>';
 const result=all.filter(r=>included(r,state.filter)),priority=["perf","bring","mixed","pmic","plane","prop","traction","t1","t2","scada","orbit","vrm","charger","power","inverter","pcb","t0","bms","motion","vehicle","shipauto","server","field","cell","antenna","test"];
 const idx=r=>priority.indexOf(r.id)===-1?100:priority.indexOf(r.id);
 result.sort((r,t)=>idx(r)-idx(t));
 const prefix=i?"Industry":"Discipline";
 const small='<label class="mobile-index"><select id="directory4" aria-label="'+prefix+'">'+data.map(([id,[title]],j)=>'<option value="'+id+'" '+(id===key?"selected":"")+'>'+n(j+1)+'  /  '+title+'</option>').join("")+'</select>'+ico("next")+'</label>';
 const rail='<div class="rail4">'+data.map(([id,[label]],j)=>btn("dial-"+id,'<span>'+n(j+1)+'</span><b>'+label+'</b><i></i>',"entry4",'aria-pressed="'+(id===key)+'"')).join("")+'</div>';
 const plate='<section class="plate">'+texture+'<div class="graticule"></div><div class="rotor">'+specimen(key)+'</div><div class="plate-copy"><span class="coord">'+prefix+' &nbsp; '+n(pos+1)+' / '+n(data.length)+'</span><h2>'+name+'</h2><p>'+desc+'</p>'+btn("entire","View all "+all.length+" paths"+ico("link"),"all4")+'</div></section>';
 const items=result.slice(0,4).map((r,j)=>btn("route-"+r.id,'<span><b>'+r.name+'</b><small>Lab · '+unitName(r.unit)+'</small></span><span class="edge">'+ico("link")+'</span>',"choice4")).join("");
 return '<section class="catalog4"><div class="scope4">'+modes("axis-",["By discipline","By industry"],i,"toggle4")+small+rail+btn("axis-2","All "+countRoles+" paths"+ico("link"),"all4 browse4")+'</div><div class="focus4">'+plate+'<div class="strip4"><span>'+(state.filter?result.length+(result.length===1?" match":" matches"):"Explore paths")+'</span>'+filter+'</div><div class="sheets4" aria-live="polite">'+items+'</div>'+((result.length>4&&state.filter)||key==="grid"||key==="utility"?'<div class="below4">'+(key==="grid"||key==="utility"?compareLink():"")+(result.length>4&&state.filter?go("familyback","See all "+result.length+" paths"):"")+'</div>':"")+'</div></section>';
}
function pathsPage(){
 const i=state.axis;
 const head='<div class="mast4"><h1>Career paths</h1>'+btn("scope",ico("wave")+'Try the oscilloscope lab'+ico("link"),"try4")+'</div>';
 return head+(i===2?modes("axis-",["By discipline","By industry","All paths"],i)+showPaths(catalog,r=>disciplines[r.discipline][0],false):careerTiles(i))+foot(go("learn","All topics"),go("practice","Open a lab"));
}
const grouping=(arr,fn)=>{let o=new Map;for(const e of arr){const key=fn(e);if(!o.has(key))o.set(key,[]);o.get(key).push(e)}return [...o]};
function showPaths(arr,by,scoped){
 return grouping(arr,by).map(([label,rows])=>'<section class="path-block"><h3>'+label+'</h3><div class="path-list">'+rows.map(r=>btn((scoped?"route-":"open-")+r.id,'<span><b>'+r.name+'</b><small>'+r.summary+'</small></span>'+ico("next"),"routebtn")).join("")+'</div></section>').join("");
}

function familyPage(){
 const k=state.family,[name,desc]=directoryOf(k),industry=!!industries[k],all=entriesOf(k);
 const other=industry?disciplines:industries;
 const selected=state.filter;
 const matches=all.filter(r=>included(r,selected));
 const opts=Object.entries(other).filter(([id])=>all.some(r=>included(r,id)));
 const select='<label class="path-picker"><span>'+(industry?"Discipline":"Industry")+'</span><select id="cross-scope"><option value="">All '+(industry?"disciplines":"industries")+'</option>'+opts.map(([id,data])=>'<option value="'+id+'" '+(selected===id?"selected":"")+'>'+data[0]+'</option>').join("")+'</select>'+ico("next")+'</label>';
 const parent=industry?"By industry":"By discipline";
 const how=r=>industry?disciplines[r.discipline][0]:r.cluster;
 const top=k==="silicon"?"Post-silicon validation":k==="grid"?"Protection, substations & lines":k==="conversion"?"Converter design":industry?"Power electronics":"";
 const rows=matches.filter(r=>how(r)===top).concat(matches.filter(r=>how(r)!==top));
 return '<div class="etrail">'+btn("paths","Career paths")+ico("next")+btn("axis-"+(industry?1:0),parent)+ico("next")+'<b>'+name+'</b></div><div class="cat-top">'+title(name)+go("axis-"+(industry?0:1),industry?"Browse disciplines":"Browse industries")+'</div><p>'+desc+'.</p>'+select+'<div class="result-line" aria-live="polite">'+matches.length+(matches.length===1?" career path":" career paths")+(k==="grid"||k==="utility"?compareLink():"")+'</div>'+showPaths(rows,how,true)+foot(go("paths","All categories"),go("practice","Practice a lab"));
}
function pathPicker(active){
 const choices=catalog.slice().sort((x,y)=>x.name.localeCompare(y.name));
 return '<label class="path-picker"><span>Switch path</span><select aria-label="Switch career path">'+choices.map(r=>'<option value="'+({prep:"question-",work:"task-"}[state.page]||"route-")+r.id+'" '+(r.id===active?"selected":"")+'>'+r.name+'</option>').join("")+'</select>'+ico("next")+'</label>';
}
const careersCrumb=()=>'<div class="etrail">'+btn("paths","Career paths")+(state.family?ico("next")+btn("familyback",directoryOf(state.family)[0]):"")+'</div>';
function moduleLink(k,action){
 const done=state.done.includes(k);
 const label=(action.startsWith("study-")&&state.page==="role"?"02 · ":"")+(done?"Lab complete · Review lesson":state.page==="field"?"":"Guided lab");
 return btn(action,'<span class="flask">'+ico("labs")+'</span><span class="mltext">'+(label?'<small>'+label+'</small>':"")+'<b>'+unitName(k)+'</b><span>'+(k==="rc"?"Diagnose a change in filter gain":units[k][1])+'</span></span><span class="mlink">'+(done?"Review":"Open")+'</span>'+ico("link"),"module-link");
}
function rolePage(){
 const r=roleFor(state.chosen),k=r.unit,index=["t0","t1","t2"].indexOf(r.id),e=extraRoles.find(t=>t[0]===r.id),track=tracks[index];
 const section=fields[pathSubject(r)][0];
 const bread=careersCrumb();
 const header='<div class="role-badges">'+btn("family-"+r.discipline,disciplines[r.discipline][0],"taglink")+r.ind.map(i=>btn("family-"+i,industries[i][0],"taglink")).join("")+'</div>'+(firstJob[r.id]?'<section class="path-section"><h3>What job postings list</h3><p>'+firstJob[r.id]+'</p></section>':"");
 const project=track?track[10]:r.name+" project";
 const skill=(name,desc,link)=>'<details><summary>'+name+'</summary><p>'+desc+'</p>'+link+'</details>';
 const practiceLinks={t0:["14.10","11.16","24.12"],t1:["27.9","27.7","27.23"],t2:["27.1","27.22","27.5"]};
 const tasks=track?track.slice(4,7).map(([name,desc],j)=>skill(name,desc,studyLink(practiceLinks[r.id][j]))).join(""):e?e.slice(3,5).map((text,j)=>skill(["Build a test case","Evaluate the evidence"][j],text,j?go("question-"+r.id,"Practice the interview"):go("task-"+r.id,"Open the project"))).join(""):"";
 return bread+title(r.name)+'<p>'+r.summary+'</p>'+header+
 '<section class="path-section"><h3>Learning sequence</h3><div class="lightrow"><span>01</span><b>Study these lessons in order</b></div><div class="path-lessons">'+pathLessons[r.id].split(" ").map(studyLink).join("")+go("review-"+r.id,"More on "+section)+'</div>'+moduleLink(k,"study-"+r.id)+'<div class="lightrow"><span>03</span>'+go("task-"+r.id,project)+'</div></section>'+
 (tasks?'<section class="path-section"><h3>Skills to practice</h3><div class="unitWrap">'+tasks+'</div></section>':"")+
 '<section class="path-section"><h3>Portfolio assignment</h3><p>'+r.task+'</p>'+go("task-"+r.id,"Open the project")+'<h3>Interview practice</h3>'+go("question-"+r.id,"Try the interview question")+'</section>'+
 (index>=0?scope(index):gridTeams.some(team=>team[0]===r.id)?compareLink():"")+pathPicker(r.id)+foot(back(state.family?"familyback":"paths","Back to career paths"),go("practice","Practice"));
}
// Topic selection is editorial. Each set cites the origin of the themes.
// The numerical cases, follow-ups and solutions are original EE Review material.
const interviewSets=[
 ["board","Hardware integration and validation","t0",[
    ["Candidate account","ECE internships · serial buses and electrical margins","https://www.reddit.com/r/ECE/comments/iwmpw7"],
    ["Candidate account","PCB interview · transistor whiteboard exercise","https://www.reddit.com/r/ElectricalEngineering/comments/1ch9xvd"],
    ["Technical reference","TI · I²C pull-up calculations, p. 30","https://www.ti.com/lit/an/sbaa565/sbaa565.pdf#page=30"],
    ["Technical reference","TI SLYT467 · Remote sensing and path resistance","https://www.ti.com/lit/an/slyt467/slyt467.pdf"],
    ["Practice guide","Hardware interview guide · questions by topic (2023)","https://www.hardwareinterviews.fyi/t/top-electrical-engineering-interview-questions/807"]
  ],[
    ["Moving a link to four levels","30.2",
     "A link sends 32 Gb/s with two voltage levels. The channel loses 30 dB at 16 GHz, half the symbol rate, and the link works. The next version sends 64 Gb/s with four levels (PAM4) at the same symbol rate, so the loss stays the same. What happens to the noise margin?",
     "Four levels leave three gaps, called eyes, in the same swing, so each is one third as tall. That is 20 log 3 = 9.5 dB less signal against the same noise. At 16 GHz an 800 mV swing arrives as 25 mV, and a third of that is 8.4 mV. The receiver must also undo the channel’s smearing (equalize), but that does not win back the 9.5 dB.",
     "How much channel loss would give four levels the old spacing at the receiver?",
     "The channel must lose 9.5 dB less, so about 20.5 dB at 16 GHz. That is only a first screen. Four levels also need a more linear transmitter, tighter timing and error correction."],
    ["The second sensor breaks the bus","20.1",
     "An open-drain bus has 2.2 kΩ pull-ups. A second sensor brings total bus capacitance to 200 pF. Does a 300 ns maximum 30–70% rise time still hold?",
     "An exponential rise reaches fraction x at −RC ln(1 − x). Subtract the 30% time from the 70% time to get 0.8473RC, about 373 ns. The limit is missed. The nominal pull-up must be at most 1.77 kΩ for this capacitance.",
     "Would you immediately fit 1 kΩ?",
     "Check low-level sink capability first. At 3.3 V and 0.4 V low the resistor demands 2.9 mA. Check worst-case tolerances, all parallel pull-ups and probe capacitance. Measure at the receiving pin."],
    ["The rail fails only on one bench","24.11",
     "Two benches report 85 mV and 25 mV of overshoot on the same low-voltage rail. Which capture should go in the release report?",
     "Keep both until the difference is explained. Compare the test point, return connection, probes, bandwidth, sample rate and applied load step. Swap one variable at a time on the same unit. Repeat with a short local return on this isolated test fixture.",
     "The peak follows the probe. Does the board pass?",
     "That implicates the measurement chain. Characterize it with a known input, then compare the corrected measurement and its uncertainty with the specified bandwidth and limit."],
    ["A gate drive looks high enough","6.11",
     "A board uses a low-side MOSFET to switch 3 A. Its threshold is 1.4 V. The gate driver delivers 1.8 V. Is that a sufficient design review?",
     "Threshold describes the onset of conduction at a specified test current. Find the guaranteed on-resistance at the minimum actual gate-to-source voltage and operating temperature. Without that evidence the 3 A drop and heating are unresolved.",
     "A suitable replacement guarantees 45 mΩ at the design corner. What loss remains?",
     "At 3 A continuous conduction, I²R gives 405 mW. Add switching losses where applicable and check the thermal path, current waveform and transient limits."],
    ["The rail is right at the regulator","29.5",
     "A 3.3 V rail reads 3.30 V at the regulator and 3.17 V at the load while drawing 2.6 A. The load accepts ±5%. The next build draws 4 A. Is it ready?",
     "No. The path drops 130 mV at 2.6 A, so it is 50 mΩ. At 4 A it drops 200 mV and the load sees 3.10 V. The limit is 3.135 V. Lower both supply and return resistance, or move the regulator closer.",
     "Would remote sense, where the regulator measures at the load, fix it?",
     "Only at the sensed load. The regulator would output 3.50 V, above the 3.465 V ceiling for any similar load near the regulator. The path still burns 0.8 W."]
  ]],
 ["protection","Protection and control","t1",[
    ["Discussion","PowerSystemsEE · recalled protection topics and fault types","https://www.reddit.com/r/PowerSystemsEE/comments/1pnjlmz/protection_controls_internship_technical_interview/"],
    ["Discussion","PowerSystemsEE · instrument transformers and relay schemes","https://www.reddit.com/r/PowerSystemsEE/comments/1sj5oni/system_protection_internship_interview/"],
    ["Technical reference","SEL · CT sizing and saturation","https://cms-cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6954_CTSizing_RC_20191105_Web.pdf?v=20200427-171017#page=4"],
    ["Technical reference","NERC LL20200702 · in-service check after a wrong CT ratio","https://www.nerc.com/pa/rrm/ea/Lessons%20Learned%20Document%20Library/LL20200702_Commissioning_Testing.pdf"],
    ["Practice guide","Liberty Utilities · describing your own part in a result (2025)","https://libertyutilities.com/careers/blog/interview-like-a-pro-tips-to-make-a-good-impression.html"],
    ["Technical reference","NERC PRC-005-6 · trip coil and control circuit checks","https://www.nerc.com/pa/Stand/Reliability%20Standards/PRC-005-6.pdf"],
    ["Technical reference","PowerStream · copper wire resistance by gauge","https://www.powerstream.com/Wire_Size.htm"],
    ["Technical reference","NERC TPL-001-5.1 · planning events and single points of failure","https://www.nerc.com/pa/Stand/Reliability%20Standards/TPL-001-5.1.pdf"],
    ["Practice guide","Northeastern University · asking clarifying questions","https://careers.northeastern.edu/resources/interview-type-technical/"],
    ["Technical reference","NREL and University of Idaho · how inverters affect relay elements (2025)","https://www.osti.gov/servlets/purl/3011876"]
  ],[
    ["A relay waiting for fault current","27.4",
     "A 100 MVA battery plant feeds a three-phase 34.5 kV line. Its inverters limit current to 1.2 times rated. The line relay trips above 2,400 A. That setting was chosen for a generator of the same rating, which supplied 5 times rated. Will the relay detect a fault fed only by the plant?",
     "No. Rated current is 100 MVA ÷ (√3 × 34.5 kV) = 1,673 A. The inverters supply at most 1.2 times that, 2,008 A, so the relay does not trip. A generator would have supplied 8,367 A. A lower setting does not solve it, because 2,008 A is only 20% above full load. Use protection that does not need high current, such as comparing both line ends (differential).",
     "The grid end feeds 12,000 A into the fault and trips. Is that enough?",
     "Only at that end. After the grid breaker opens, the plant still feeds the fault with 2,008 A, below the setting. The plant end needs its own way to trip, such as a trip signal sent from the grid end (transfer trip) or voltage-based protection."],
    ["One millisecond between two ends","27.8",
     "A relay scheme protects a power line. It subtracts time-stamped current samples from the two ends and trips the line above 300 A of difference. The load is 1,000 A at 60 Hz with no fault. The clock at one end drifts 1 ms from the other. What happens?",
     "One millisecond at 60 Hz is a phase error of 0.001 × 60 × 360° = 21.6°. Two equal currents 21.6° apart differ by 2 × 1,000 A × sin(21.6° ÷ 2) = 375 A. That is above 300 A, so the scheme can trip a healthy line on plain load.",
     "What time error keeps the false difference under 10 A?",
     "About 26 µs. A difference of 10 A in 1,000 A is an angle of 0.01 radian. Divide by 2π × 60 Hz to get the time. So the two clocks must agree within microseconds. The scheme must also notice a clock it cannot trust, and then stop comparing and use other protection."],
    ["Did the relay see pickup?","27.7",
     "A disturbance record shows 720 A primary on a feeder with a 600 to 5 current transformer (CT). An ideal phase element picks up at 5.5 A secondary. What can the record establish?",
     "The nominal ratio is 120 to 1. The equivalent secondary current is 6 A, or 1.09 times pickup. That clears the stated magnitude threshold for a faithful CT and matching RMS window. Timing, supervision, output logic and breaker response remain separate questions.",
     "The breaker stayed closed. What evidence comes next?",
     "Compare time-aligned current, pickup and timing bits, blocking inputs, trip output, trip-coil indication and breaker position. Verify the active settings group and channel mapping before assigning a cause."],
    ["Through current looks internal","27.8",
     "A two-terminal differential zone defines both currents positive into the zone. At one instant the compensated samples read +5 A and −4 A. What residual would a simple sum show?",
     "The signed sum is +1 A. Ideal equal through currents would cancel under this convention. That residual alone cannot classify the fault. Check the full waveforms, polarity, ratio compensation, alignment, CT saturation and the actual restraint characteristic.",
     "Why might an external fault produce this pattern?",
     "High through current can saturate one CT more than the other. Compare onset and distortion with the through-current magnitude and adjacent records before inferring an internal fault."],
    ["A sequence-current sanity check","27.4",
     "A fault study gives phase-current phasors of 900 A at zero degrees, zero and zero at the fault. What zero-sequence and residual current should you expect?",
     "Zero-sequence current is the complex sum of all three phase currents divided by three, here 300 A at zero degrees. The residual is three times that value, or 900 A. The other two sequence components also equal 300 A for this ideal phase-A-only set.",
     "Can you use that same residual on the other side of a transformer?",
     "Only after checking winding connections, grounding and the measurement location. A delta winding can support circulating zero-sequence current without passing it into its external lines."],
    ["The relay and the meter disagree by one third","27.7",
     "A trusted meter shows 432 A on a feeder. The new relay shows 288 A, and its current transformer (CT) delivers 1.8 A. The settings assume an 800 to 5 CT and a 4 A trip threshold (pickup). What is wrong?",
     "The CT is 1200 to 5, since 432/1.8 = 240. The relay uses 160. Pickup is wrong too. 4 A means 960 A on the feeder, not 640 A. Stop and confirm the CT’s ratio tap.",
     "You correct the ratio and the display reads 432 A. Done?",
     "No. The 4 A pickup still means 960 A. It needs 640/240 = 2.67 A under an approved change. Then check every phase. Never open a live CT secondary."],
    ["The breaker trips but the coil is short of volts","27.7",
     "A breaker opens in a trip test. The settled readings are 112 V at the battery, 78 V at the trip coil and 9 A. The drawings show 0.8 Ω of wire. The coil needs 70 V. Do you accept?",
     "No. The path drops 34 V at 9 A, or 3.8 Ω, so 3 Ω is unexplained. A battery sagging to 105 V gives the coil 73 V, only 3 V spare. Under an approved plan, measure each contact during a trip.",
     "The trip-circuit monitor looked healthy all year. Why?",
     "It only checks continuity at a tiny current. At 5 mA, 3 Ω drops 15 mV. At 9 A it drops 27 V. Track coil voltage every trip."],
    ["Energize tonight without the pilot channel","27.8",
     "A 40-mile line is ready, but its pilot channel, which trips both ends together, has failed. Zone 1 trips without delay and reaches 85% from each end. Zone 2 covers the rest in 24 cycles. Nearby generators lose stability after 12. Energize tonight?",
     "No. Both ends trip fast only from 15% to 85%, or 28 miles. Within 6 miles of either end, one terminal takes 24 cycles, twice the limit. Tell the decision owner in writing. Repair the channel or study lower generation.",
     "What if Zone 2 clears in 9 cycles?",
     "That beats 12, but Zone 2 reaches past the line and could trip for a neighbor’s slow fault. Check coordination, get approval and set an expiry date."],
    ["The log shows a trip command","27.24",
     "In a simulated trip test the command appears in the event log. Does that prove the breaker opened?",
     "A command records intent. Trace the separate position contact to the indicated point and compare its change with current interruption. The three records answer different questions.",
     "Why is zero current alone inconclusive?",
     "An unloaded circuit can carry no current while its breaker is closed. Check the independent position indication and its timestamp."]
  ]],
 ["planning","Transmission planning","t2",[
    ["Candidate account","Junior planning interview · load flow, outages and voltage","https://www.reddit.com/r/interviews/comments/1o73i38"],
    ["Discussion","PowerSystemsEE · transmission engineering work","https://www.reddit.com/r/PowerSystemsEE/comments/1pc030l/what_exactly_do_transmission_engineers_do/"],
    ["Technical reference","ERCOT Planning Guide, December 1, 2026 · voltage criteria in section 4.1.1.4","https://www.ercot.com/files/docs/2026/11/30/December-1-2026-Planning-Guide.pdf"],
    ["Practice guide","Transmission planning engineer · typical duties","https://jobdescription.org/jobs/energy/transmission-planning-engineer"],
    ["Technical reference","Texas A&M ECEN 615, Lecture 16 · line outage distribution factors, slide 26 (2019)","https://overbye.engr.tamu.edu/wp-content/uploads/sites/146/2019/10/ECEN615_Fall2019_Lect16-1.pdf"],
    ["Technical reference","NERC TPL-001-5.1 · system adjustments and facility ratings, Table 1","https://www.nerc.com/pa/Stand/Reliability%20Standards/TPL-001-5.1.pdf"],
    ["Technical reference","NERC Incident Review · loss of large loads during repeated faults (2025)","https://nerc.com/pa/rrm/ea/Documents/Incident_Review_Large_Load_Loss.pdf"],
    ["Technical reference","ERCOT NOGRR282 · ride-through for large computing loads","https://www.ercot.com/mktrules/issues/NOGRR282"],
    ["Technical reference","NERC white paper · grid-forming and grid-following inverters (2021)","https://www.nerc.com/comm/RSTC_Reliability_Guidelines/White_Paper_Grid_Forming_Technology.pdf"]
  ],[
    ["Three dips in one minute","27.6",
     "A 230 kV line has a fault, and its breaker switches it back on five times (reclosing). That makes six short voltage dips, at 0, 1, 12, 18, 50 and 56 s. Each fault clears correctly. A 1,200 MW data center moves to backup power after 3 dips within 60 s, and only staff can switch it back. What happens?",
     "The third dip, at 12 s, removes the whole site, although every relay worked. The 1,200 MW stays off until staff bring it back. Ask each large load for its dip settings and check them against the reclosing plan. Study its loss like the loss of a large generator.",
     "The grid has lost the whole 1,200 MW load. Its generators store 120,000 MW·s of kinetic energy at 60 Hz. How fast does frequency rise?",
     "The swing equation gives frequency × lost load ÷ (2 × stored energy) = 60 × 1,200 ÷ (2 × 120,000) = 0.30 Hz per second upward, before any control acts. Voltage rises too, because the lines carry less. Generation must back down and capacitor banks may have to switch out."],
    ["The battery plant arrives late","27.6",
     "The spinning generators of a 60 Hz grid store 100,000 MW·s of kinetic energy. The grid loses 1,000 MW of generation. A grid-following battery plant measures frequency first and injects power 0.4 s after the loss. How far has frequency fallen by then?",
     "The initial rate is frequency × lost power ÷ (2 × stored energy) = 60 × 1,000 ÷ (2 × 100,000) = 0.30 Hz per second. In 0.4 s frequency falls about 0.12 Hz, to 59.88 Hz, with no help from the plant. In that gap, mainly the stored energy slows the fall.",
     "Half the generators retire and plants like this replace them. The grid again loses 1,000 MW. How far does frequency fall in 0.4 s?",
     "Stored energy halves, so the rate doubles to 0.60 Hz per second and the fall is 0.24 Hz. A grid-forming inverter holds its own voltage and responds at once, without waiting for a frequency reading. Its help is limited by its current rating and its spare power."],
    ["Two circuits share an export","27.22",
     "A lossless two-bus model sends 150 MW over two identical parallel lines. Each has a 100 MVA post-contingency rating. One line opens and the transfer stays fixed. What can you conclude before an AC solve?",
     "The base case splits into 75 MW per line. In the stated two-bus case the survivor carries 150 MW. Its apparent power is at least 150 MVA, so the rating is exceeded even at zero reactive flow. This is a screening conclusion for the assumed topology.",
     "Would you double the flow in a meshed system?",
     "No. Use the actual post-outage network. Confirm topology and dispatch, solve the AC case, inspect both ends, voltages, reactive limits and applicable duration ratings, then test candidate remedies."],
    ["The generator hits a limit","27.5",
     "A power-flow case holds a generator bus at 1.03 per unit by producing 92 MVAr. The unit’s upper reactive limit under study is 80 MVAr. What must be reconsidered?",
     "The unconstrained solution requests 12 MVAr beyond the modeled capability. With no other voltage regulator there, enforce the reactive limit, fix the injection at 80 MVAr and solve for voltage. The usual bus representation changes from PV to PQ.",
     "Is the new voltage necessarily below the planning criterion?",
     "The deficit alone cannot give a voltage. Check other voltage controls, load models and the solved result against the criterion and operating scenario used for the study."],
    ["A case refuses to solve","27.1",
     "An imported transformer is 0.10 per unit on 50 MVA. A colleague enters 0.10 on 100 MVA at matching voltage bases. The outage case diverges. Where would you start?",
     "At matching voltage bases, multiply by new MVA base divided by old. The correct impedance is 0.20 per unit. First check whether the software already performs this conversion. Reconcile the corrected intact case before rerunning the contingency.",
     "Does nonconvergence establish voltage collapse?",
     "No. Check islands and balancing sources, inconsistent controls, data errors and initialization. A credible unstable condition needs further study after validating the model and solver behavior."],
    ["The capacitor step is bigger than the study","27.10",
     "A 30 MVAr capacitor bank closes on a 138 kV bus. The bus rises from 137.0 to 140.4 kV. The planning study predicted 1.5%. What does the difference suggest?",
     "The rise is 2.5%. As a fraction it is about bank MVAr divided by short-circuit MVA, a measure of source strength. That implies about 1,200 MVA, while the study implies 2,000. The real source looked weaker. Check for a line or generator outage, then for a transformer tap change.",
     "One source line was open. Does that validate the model?",
     "Not by itself. Open that line in the study and rerun the step. It should give about 2.5% and match the reactive flows elsewhere."],
    ["The redispatch runs out of generator","27.22",
     "Line M carries 210 MW and line K 250. If K trips, 40% moves to M. M can carry 277 MW. With K out, each megawatt moved from plant P to Q takes 0.45 MW off M. P makes 60 MW. Can this redispatch protect M?",
     "No. M would carry 310 MW, so 33 MW must come off. That needs 73 MW from P, which has 60. M still carries 283 MW. Find another resource, then confirm with an AC solution.",
     "K later trips from those flows and M settles at 288 MW. Change the 40%?",
     "The record implies 31% (78/250). Do not edit the factor to fit. Check line status and impedances, then whether generation had moved."],
    ["A flexible load without a number","27.11",
     "A 400 MW computing site calls itself flexible. After the worst outage, the area can serve 250 MW continuously and 350 MW for 15 minutes. The site sheds 5 MW per minute. How much load do you support?",
     "In 15 minutes it sheds 75 MW, so the ceiling is 250 + 75 = 325 MW. Each minute of delay costs 5 MW. Support 250 MW now, and more only with enforceable curtailment, telemetry and witnessed testing.",
     "It claims to ride through any fault. What do you ask?",
     "How deep, how long and how many voltage dips per minute? In 2024, six faults in 82 seconds dropped about 1,500 MW of load. Some equipment disconnects after several dips."]
  ]],
 ["analog","Analog and mixed signal","analog",[
    ["Candidate account","Chip design · analog interview experiences in the comments","https://www.reddit.com/r/chipdesign/comments/1m4d7bg/analog_ic_design_interview_questions/"],
    ["Practice guide","Hardware FYI · analog and digital interview topics","https://www.hardwareinterviews.fyi/t/top-electrical-engineering-interview-questions/807"],
    ["Discussion","Electrical Engineering Stack Exchange · amplifier limits","https://electronics.stackexchange.com/questions/743480/opamp-interview-question?noredirect=1"],
    ["Practice guide","Altium · what DC bias does to ceramic capacitors (2026)","https://resources.altium.com/p/breaking-down-mlcc-surprises"]
  ],[
    ["A signal below the noise","38.2","A light sensor gives a signal of 2 µV rms. The noise at its output is 0.5 mV, spread evenly over 250 kHz. You can switch the light on and off at any frequency. How do you measure the signal?","Switch the light at a few kilohertz, away from the power line, and use the same generator as the reference of a lock-in amplifier. The noise density is 0.5 mV ÷ √250,000 = 1 µV/√Hz. One RC stage with T = 1 s has a noise bandwidth of 1/(4T) = 0.25 Hz and leaves 0.5 µV. With T = 25 s, 0.1 µV is left, and the signal is about 20 times as large. Switched light is a square wave, and a lock-in with a sine reference reads only 0.90 of it. Then the signal is 18 times as large.","The lock-in reads almost 0, although the light switches as it should. What do you check first?","The phase. At 90° between signal and reference, the product averages to zero. Shift the reference by 90°, or use a dual-phase lock-in, which shows the size at any phase. Then check that you waited five time constants."],
    ["Two washers that look alike","38.3",
     "A sorting machine has a coil that works at 10 kHz. Two kinds of washers have the same shape and lie flat on a belt. One is copper and has its peak frequency at 1 kHz. The other is an alloy with 19 times the resistivity. How does the machine tell them apart?",
     "By the phase of the signal, not by its strength. The shape is the same, so the inductance is the same, and only R changes. The peak frequency R ÷ (2πL) of the alloy is 19 kHz. The angles are 90° + arctan(10 ÷ 1) = 174° and 90° + arctan(10 ÷ 19) = 118°, so they are 56° apart. The strength changes a lot with the distance to the coil. The angle does not.",
     "Steel screws fall onto the belt. Which angle do they give, and what can go wrong?",
     "Small steel parts give an angle near 0° at a low frequency, because they pull the field in. In large parts, or at a high frequency, the eddy currents win, and the angle moves toward 180°. Then steel can look like copper. Take the steel out with a magnet first, or compare the angles at two frequencies."],
    ["A tone that no input filter removes","17.9",
     "A 16-bit analog-to-digital converter takes 250,000 samples per second (250 kS/s) and the signal band ends at 100 kHz. After a new 1.2 MHz switching regulator is fitted, a tone appears at 50 kHz. No change to the input filter removes it. Where does it come from?",
     "A sampled tone appears at its distance from the nearest multiple of the sample rate. Five times 250 kHz is 1.25 MHz, so 1.2 MHz shows up at 50 kHz. It probably enters through the supply or the reference, behind the input filter. To confirm the source, move the regulator to 1.21 MHz. The tone must move to 40 kHz.",
     "The supply ripple is 20 mV peak to peak. The converter weakens it by 40 dB at 1.2 MHz (supply rejection). Is the tone visible with a 4.096 V range?",
     "Yes. 40 dB is a factor of 100 and leaves 200 µV. One code is 4.096 V ÷ 65,536 = 62.5 µV, so the tone spans about 3 codes. Add supply filtering that still works at 1.2 MHz. Or lock the regulator to 5 times the sample rate, so the ripple becomes a constant offset."],
    ["A noisy 14-bit converter","17.13",
     "A 14-bit converter measures 62 dB signal-to-noise ratio with a 10 MHz input. The ideal figure is 86 dB. The team blames the sampling clock, which has 250 fs (femtoseconds) of rms jitter, or random timing error, and orders a better oscillator. Will it help?",
     "No. Jitter limits the ratio to −20 log(2π × 10 MHz × 250 fs) = 96 dB, far above 62 dB. The clock would need 12.6 ps of jitter to explain the result. Look at amplifier noise, reference noise and the signal level. To check, halve the input frequency. A jitter limit would improve by 6 dB.",
     "Does the clock matter with a 400 MHz input?",
     "The limit drops by 32 dB to 64 dB, because 400 MHz is 40 times higher. If all other noise stays at 62 dB, the clock adds 63% to the noise power and the ratio falls to about 60 dB. A better oscillator can win back up to 2 dB."],
    ["Ten microfarads on the label","29.8",
     "A low-dropout regulator needs at least 4.7 µF at its 5 V output to stay stable. The board has a 10 µF, 6.3 V ceramic in a small case. Its curve shows 30% of the value left at 5 V. Tolerance can take 20% and cold another 15%. Is it stable?",
     "Not by the numbers. 10 µF × 0.30 × 0.80 × 0.85 = 2.0 µF, under half the 4.7 µF needed. The label gives the value without DC voltage. Expect ringing after load steps, worst in the cold. The part is not faulty, and a meter still reads about 10 µF.",
     "Would two in parallel be enough?",
     "That gives 4.1 µF, still short. Three give 6.1 µF. A 16 V part in a larger case that keeps 80% at 5 V gives 5.4 µF alone. Check the regulator’s upper limit and its allowed series resistance as well."],
    ["A correct gain gives the wrong answer","1.2",
     "A noninverting stage uses 9 kΩ feedback and 1 kΩ to ground on a 0–5 V supply. Its input is 0.40 V DC plus a 0.20 V peak sine. What waveform would you expect?",
     "Ideal closed-loop gain is 1 + 9/1 = 10. The requested output spans 2 to 6 V. The upper excursion is impossible on this supply. Check guaranteed output swing at the load and input common-mode range before choosing a smaller gain or changing bias.",
     "Would changing to a rail-to-rail part preserve the waveform?",
     "It still cannot produce the requested 6 V from that rail in this ordinary stage. Check headroom quantitatively rather than relying on a part label."],
    ["The filter hides a phase error","31.2",
     "Two identical sensors see a 1 kHz tone. One channel adds a 1 kΩ, 100 nF first-order low-pass. If the other channel is ideal, what relative error should appear?",
     "For an unloaded filter, ωRC is about 0.628. The filtered magnitude is 1/√(1 + 0.628²), about 0.847 of the other channel. Phase is about −32.1°. That lag corresponds to roughly 89 µs at this frequency.",
     "Would one fixed time correction align broadband data?",
     "The phase is nonlinear in frequency. Measure the complex ratio across the passband and assess whether matching the analog paths or equalizing them is necessary."],
    ["A converter remembers the last channel","31.6",
     "A 12-bit converter alternates between opposite ends of its range. Its single-pole acquisition path has τ = 100 ns. Is 900 ns enough for half a code of settling error?",
     "The residual in codes is 4096 exp(−9), about 0.5055. The ideal half-code requirement needs at least 100 ln(8192) = 901.09 ns. Round upward to a supported interval and budget real tolerances.",
     "How would you distinguish incomplete settling from gain error?",
     "Vary the previous channel while holding the measured input fixed. Sweep acquisition time. History-dependent error that decays with longer acquisition points to settling."]
  ]],
 ["digital","FPGA and digital design","fpga",[
    ["Candidate account","FPGA interview · checking timing slack in a circuit","https://www.reddit.com/r/FPGA/comments/yg2jpz"],
    ["Practice guide","Nandland · FPGA, FIFO and clock-domain interview topics","https://nandland.com/part-2-the-interview/"],
    ["Candidate account","Design verification interview · coverage, constraints and assertions (2026)","https://www.geeksforgeeks.org/interview-experiences/qualcomm-interview-experience-for-design-verification-engineer-engineer-iii/"]
  ],[
    ["Gray pointers in a FIFO of six","9.10",
     "An asynchronous FIFO, a buffer between two clocks, has 6 places. Its read and write pointers count 0 to 11, twice around, so that full and empty look different. Each crosses to the other clock in Gray code through two flip-flops. Tests pass, but rare false full flags appear. Why?",
     "Gray code changes one bit at each step up, but the wrap back to the start is safe only for some ranges. Here it goes from 11 to 0, which is 1110 to 0000 in Gray code. Three bits change at once, and the other clock can catch any mix of them. Use 8 places and the full cycle of 16. Or count from 2 to 13, where the wrap in Gray code, 1011 to 0011, changes one bit.",
     "Can a FIFO with 5 places work?",
     "Yes. The pointer then has 10 values, and counting from 3 to 12 wraps from 1010 to 0010 in Gray code. The number of values must be even. Each step makes the count of ones odd or even in turn, so a closed loop has an even number of steps."],
    ["A million random tests pass","32.24",
     "A packet filter fails only when two 32-bit fields are equal. The test bench draws both fields at random and runs 1,000,000 tests each night. All pass, and code coverage is 100%. Is the block verified?",
     "No. Equal fields occur once in 2³² tests, about 4.3 billion. One night finds the bug with 0.023% probability. Code coverage shows that each line ran, not that each case was tried. Add a coverage point for equal fields and make the generator produce them often, or prove the rule with a formal tool.",
     "The generator now makes the fields equal in 1% of tests. How many tests give a 99.9% chance of a hit?",
     "Solve 0.99ⁿ = 0.001, so n = log 0.001 ÷ log 0.99. That gives 688 tests. If real packets are just as random, a million per second across all units hit the bug about every 72 minutes."],
    ["A register to reach 350 MHz","11.8",
     "A block produces its result in one 5.0 ns clock period at 200 MHz. The product needs 350 MHz, so a register is added in the middle of the path and the design now meets timing. The customer, a trading firm, says the answer arrives later than before. Are they right?",
     "Yes. Latency was one period of 5.0 ns. It is now two periods of 2.86 ns, or 5.71 ns, which is 14% later. Throughput rose from 200 to 350 million results per second. The register does not shorten the logic, and it adds a delay of its own.",
     "What about three stages at 500 MHz?",
     "Latency is 3 × 2.0 ns = 6.0 ns, 20% later than the original. If latency matters most, shorten the logic itself. Use fewer logic levels, a faster path for the common case, or parallel work."],
    ["A slower clock still fails","32.8",
     "The earliest data arrives 0.35 ns after launch. Capture skew is +0.20 ns, hold is 0.15 ns and hold uncertainty is 0.05 ns. What is the margin?",
     "With skew defined as capture arrival minus launch arrival, the earliest legal transition is 0.20 + 0.15 + 0.05 = 0.40 ns. Hold slack is −0.05 ns. A longer period leaves this same-edge check unchanged.",
     "A buffer adds 0.08 ns minimum and 0.18 ns maximum. Is that enough?",
     "Hold becomes +0.03 ns. Check that the 0.18 ns late-path penalty still fits setup, including every affected endpoint and timing corner."],
    ["A FIFO that fills every burst","9.10",
     "An empty first-in, first-out buffer accepts 80 words per µs for 4 µs. A reader drains 50 words per µs throughout that interval. What storage is implied?",
     "The net growth rate is 30 words per µs, giving 120 words in a continuous-rate model. This is an ideal lower bound. For real clocks count arrivals and departures at each edge and include startup, backpressure and pointer visibility.",
     "A burst repeats every 5 µs. Can any finite depth sustain it indefinitely?",
     "Each period adds 320 words and can drain only 250. Backlog rises by at least 70 words per period. Increase service, reduce traffic or apply backpressure."],
    ["A short interrupt disappears","9.10",
     "An asynchronous 4 ns event pulse feeds a two-flip-flop synchronizer in a 100 MHz destination. Why can an event disappear even with no observed metastability?",
     "The 10 ns sampling interval can contain the entire pulse between edges. A synchronizer can reduce metastability propagation risk for a stable level. It does not guarantee observing a short event.",
     "Would a toggle always work?",
     "Two changes before observation can cancel. Establish a spacing guarantee or use an acknowledged transfer. For queued data with independent clocks, evaluate an asynchronous FIFO."]
  ]],
 ["firmware","Embedded systems and interfaces","firm",[
    ["Candidate account","Firmware interview · scheduling decisions and ownership","https://www.reddit.com/r/embedded/comments/1tla48s"],
    ["Discussion","Embedded engineers · volatile and interrupt behavior","https://www.reddit.com/r/embedded/comments/15n9cmw"],
    ["Candidate account","ECE internships · SPI and I²C interfaces","https://www.reddit.com/r/ECE/comments/iwmpw7"],
    ["Practice guide","KORE1 · firmware questions and what a good answer contains (2026)","https://www.kore1.com/firmware-engineer-interview-questions/"],
    ["Technical reference","MCUboot · image slots, trial start and return to the old image","https://docs.mcuboot.com/design.html"],
    ["Technical reference","Arm DAI0298A · what an interrupt puts on the stack","https://documentation-service.arm.com/static/5f0352c0cafe527e86f5bc66"]
  ],[
    ["Power fails during an update","32.22",
     "A device rewrites its 600 kB application in place. The write takes 12 s. Field records show that power is lost during 1 update in 2,000, mostly because users unplug the device. The fleet has 50,000 units and gets 4 updates per year. Is that acceptable?",
     "Expect 50,000 × 4 ÷ 2,000 = 100 units per year that no longer start. During the write no complete program exists, so a power cut leaves nothing to run. Write the new program (image) to a second slot and check it there. Then switch with one small record, and keep the old image until the new one has proved itself.",
     "The flash must now hold two slots, one for the old program and one for the new. It has 1,024 kB, the loader takes 32 kB and its status records 8 kB. Do two slots fit?",
     "No. 32 + 8 + 2 × 600 is 1,240 kB, which is 216 kB too much. The image must shrink to (1,024 − 40) ÷ 2 = 492 kB, or the second slot moves to an external flash chip."],
    ["A new image on trial","32.22",
     "A loader starts a new firmware image on trial. At the next reset it returns to the old image unless the new one marked itself good. That mark comes 2 s after start. The modem driver starts at 20 s and hangs on 3% of 20,000 units. A watchdog timer resets them. What happens to these units?",
     "Those 600 units reset forever. The mark was set at 2 s, before the fault at 20 s, so the loader keeps the new image after every reset. Set the mark only after the modem runs and the update server answers.",
     "What if the mark waits for 24 hours of clean running?",
     "A trial image that is not yet marked is undone at the next reset. If 30% of the units lose power within a day, 6,000 units go back to the old image, nearly all of them healthy. Set the mark as soon as the checks pass."],
    ["Ninety-six bytes of stack left","32.18",
     "A thread has a 1,024-byte stack, filled with a pattern at start. After a week of tests, 96 bytes still hold it. On this processor an interrupt pushes 32 bytes onto the stack of the running thread, or 104 bytes once the thread has used floating point. This thread has not. Is the stack big enough?",
     "Not proven. The check shows the deepest use so far, not the deepest possible. An interrupt at that point would take 32 more bytes, and a rare call path could take the other 64. Size the stack for the build report’s worst call depth, the interrupt frame and the registers saved at a thread switch. Then add margin and a guard region.",
     "A new filter adds floating-point math to this thread. What changes?",
     "Each interrupt may now take 104 bytes instead of 32. If no interrupt hit the old peak of 1,024 − 96 = 928 bytes, the new worst case is at least 1,032 bytes, which overflows the stack. The filter’s own variables come on top. Enlarge the stack, then measure again with the filter running."],
    ["A counter loses events","32.28",
     "An interrupt increments a counter. A task reads it and then clears it. Both accesses use volatile and each word access is atomic. How can a count still vanish?",
     "An interrupt can arrive between the read and clear. Its increment is overwritten. Volatile alone provides no atomic read-and-clear transaction. Use a suitable interrupt-safe exchange or a bounded critical section for the actual processor and interrupt sources.",
     "What if the task runs on a different core?",
     "Masking local interrupts alone cannot exclude another core. Verify shared-memory ordering, coherence and which synchronization operations are safe in the interrupt context."],
    ["A timer runs one count slow","9.13",
     "A peripheral receives 8 MHz, divides by four, counts from zero through TOP and toggles a pin at wrap. What TOP gives a 1 kHz square wave?",
     "The divided clock is 2 MHz. One toggle is half the output period, so there must be 1000 counter ticks per toggle. With an inclusive terminal count, TOP is 999. With TOP = 1000 each half would have 1001 ticks, and the output would be 999 Hz.",
     "What if the captured output is 2 kHz?",
     "Compare the measured input clock and divider with the programmed values. Check whether the peripheral produces a full pulse per period or toggles once per period."],
    ["A fast SPI device returns stale bits","20.2",
     "A peripheral changes data on one clock edge and the controller captures on the opposite edge. The clock is 20 MHz with 50% duty. Clock-to-data plus flight delay reaches 22 ns and setup takes 5 ns. Does the read close?",
     "The available half period is 25 ns. The path needs 27 ns, giving −2 ns setup slack before added uncertainty. Confirm the configured edges and the timing reference points at the pins.",
     "What would a slower clock test establish?",
     "Improvement supports a timing hypothesis. Check duty cycle, first-bit behavior, skew, hold and electrical levels independently before assigning the fault to setup."]
  ]],
 ["conversion","Power electronics and drives","power",[
    ["Candidate account","Electrical Engineering Stack Exchange · buck layout interview","https://electronics.stackexchange.com/questions/568126/power-supply-interview-questions"],
    ["Discussion","Power electronics · preparing for a switch-mode design role","https://www.reddit.com/r/EEPowerElectronics/comments/1ynjcoi/need_suggestions_interview_prep_career_move_into/"],
    ["Technical reference","TI · identifying high-current switching loops","https://www.ti.com/lit/ta/ssztae5/ssztae5.pdf#page=1"],
    ["Technical reference","NVIDIA · why data centers move to 800 V DC (2026)","https://blogs.nvidia.com/blog/800-vdc-power-architecture/"],
    ["Technical reference","TI SNOAA36 · reverse conduction and dead time in GaN transistors","https://www.ti.com/lit/an/snoaa36/snoaa36.pdf"]
  ],[
    ["The same power on an 800 V bus","25.13",
     "A rack draws 120 kW through a pair of bus bars with 0.1 mΩ of total resistance. Compare the current and the loss in the bars at 48 V and at 800 V.",
     "Current is power divided by voltage: 2,500 A at 48 V and 150 A at 800 V. Loss is current squared times resistance: 625 W against 2.25 W. The voltage ratio is 16.7 and loss falls by its square, about 278. For equal loss, the 800 V bars need far less copper.",
     "The rack grows to 1 MW at 800 V. What changes?",
     "The current is 1,250 A and the same bars lose 156 W. A DC arc has no zero crossing that helps it go out. Insulation, spacing and protection must be rated for 800 V DC."],
    ["The rail overshoots when the load stops","13.15",
     "An 8-phase buck, eight converters in parallel, makes 0.8 V from 12 V with 100 nH per phase and 20 mF of output capacitance. The dip after a 400 A load step passed its test. Now the load drops by 400 A at once. Assume every high-side switch turns off instantly. How high is the overshoot?",
     "With the high-side switches off, each inductor sees only 0.8 V, against 11.2 V when current rises. Current falls at 8 × 0.8 V ÷ 100 nH = 64 A per µs, 14 times slower. Shedding 400 A takes 6.25 µs. The extra charge is a triangle, ½ × 400 A × 6.25 µs = 1.25 mC. On 20 mF that is 62.5 mV, or 7.8% of 0.8 V.",
     "What if coupled inductors cut the inductance during the step to 25 nH per phase?",
     "The fall is four times faster: 1.56 µs, 0.31 mC and 15.6 mV. Twice the capacitance would halve the overshoot again. Controller delay and capacitor resistance add to it."],
    ["Dead time on a GaN half bridge","6.15",
     "A half bridge of GaN (gallium nitride) transistors carries 20 A at 1 MHz. GaN has no body diode. When off, it conducts in reverse at 1.5 V minus its gate voltage, if you ignore resistance. Off gates sit at −3 V, and both transistors are off for 50 ns at each edge (dead time). How much power does this lose?",
     "The reverse drop is at least 1.5 − (−3) = 4.5 V. Dead time is 2 × 50 ns in each 1 µs period, or 10% of the time. Loss is 4.5 V × 20 A × 0.1 = 9 W. With the gate at 0 V it would be 3 W. A silicon body diode at 0.7 V would lose 1.4 W, plus its reverse-recovery loss.",
     "Dead time is cut to 10 ns per edge. What limits it?",
     "Loss falls to 1.8 W. The limit is overlap, when both switches conduct. Driver delays differ between parts and with temperature, and the switch node needs time to swing. Use matched drivers or adaptive dead time. Check for overlap hot and cold."],
    ["The same electronic fuse at 48 V","6.20",
     "In a car, an electronic fuse (a MOSFET that opens on overcurrent) interrupts 150 A through 5 µH of wiring. A clamp holds its drain at 80 V while the current falls. It was qualified on a 12 V bus. How much energy must it absorb there, and how much on a 48 V bus?",
     "The wiring stores ½ × 5 µH × (150 A)² = 56 mJ on both buses. But the supply also feeds the switch while the current falls. The fall takes 5 µH × 150 A ÷ (80 V − bus voltage), 11.0 µs at 12 V and 23.4 µs at 48 V. The switch absorbs ½ × 80 V × 150 A × that time, about 66 mJ at 12 V and 141 mJ at 48 V.",
     "The rear of the car needs longer wiring, 20 µH. What must the fuse absorb at 48 V?",
     "Energy grows with inductance, so the switch absorbs 563 mJ in 94 µs at 48 V. Compare that with its single-pulse rating at the starting temperature. If it is too much, add a separate clamp that takes the energy, or trip at a lower current."],
    ["Estimate a buck ripple before simulation","13.2",
     "An ideal continuous-conduction buck converts 12 V to 3 V at 500 kHz with 4.7 µH and a 2 A load. Estimate the inductor current swing and peak.",
     "Volt-second balance gives duty 0.25. On-time is 0.5 µs, with 9 V across the inductor. The rise is 9 × 0.5 / 4.7 = 0.957 A peak to peak. Add half to the load current for about 2.48 A peak.",
     "Does that model still hold at a 0.1 A load?",
     "The predicted valley would be negative. Check whether the controller allows reverse current or enters discontinuous or pulse-skipping operation."],
    ["The board rings after a layout change","13.10",
     "A synchronous buck moves its ceramic input capacitor to the far side of a connector. The schematic is unchanged. Which current path would you mark first?",
     "Trace the difference between the two switching-state current loops. The local input capacitor and the high-side and low-side switches form the fast commutation loop. Extra inductance can raise transient voltage through L di/dt. Trace return paths and vias as well as the outgoing path.",
     "Can the layout alone tell you the ringing amplitude?",
     "It identifies risk. Quantifying amplitude needs parasitics, device transitions, damping and credible measurement. Compare matched fixtures with consistent probing and load conditions."],
    ["A thermal estimate misses the hot spot","13.11",
     "A converter delivers 60 W at 92% efficiency. Its hottest switch is blamed for all the missing power. How would you challenge that conclusion?",
     "Input power is about 65.22 W, so total loss is about 5.22 W. That budget includes switching and conduction losses, magnetics, control and interconnects. A hot surface can also reflect a poor thermal path or nearby heat sources.",
     "How would you separate the hypotheses?",
     "Compare losses versus current and switching frequency at controlled temperature. Use matched thermal conditions, account for sensor placement and check that the loss breakdown closes against input and output power."]
  ]],
 ["automation","Automation and instrumentation","automation",[
    ["Discussion","PLC engineers · control loops and transmitter wiring","https://www.reddit.com/r/PLC/comments/1rpirec/what_are_your_favorite_controls_engineer/"],
    ["Discussion","PLC engineers · assessing control logic and troubleshooting","https://www.reddit.com/r/PLC/comments/1bqs8tl"],
    ["Technical reference","TI E2E · two-wire transmitters and maximum loop resistance (2014)","https://e2e.ti.com/blogs_/archives/b/precisionhub/posts/two-wire-4-20-ma-transmitters-background-and-common-issues"],
    ["Technical reference","TI SLYT847 · voltage a loop-powered transmitter needs, p. 2 (2024)","https://www.ti.com/lit/SLYT847"],
    ["Technical reference","ISA · telling a valve problem from a tuning problem","https://www.isa.org/web/acom/article/closed-loop-control-troubleshooting"],
    ["Technical reference","University of Alberta · wave shapes from a sticking valve","https://sites.ualberta.ca/~control/references/stiction/Stiction_Adconip.pdf"],
    ["Technical reference","OSHA 1910.217 · mechanical power presses, safety distance","https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.217"],
    ["Technical reference","OSHA eTool · press safety distance and stop-time checks","https://www.osha.gov/etools/machine-guarding/presses/safety-distance"],
    ["Technical reference","NIST SP 800-82r3 · remote access to plant systems, section 6.2.10","https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-82r3.pdf#page=139"]
  ],[
    ["The vendor wants a permanent tunnel","32.11",
     "A machine vendor asks for an always-on remote link to all 40 controllers on a production line. Thirty days of records for the present link show sessions on 3 days, to 2 controllers, on 1 service port. What do you grant?",
     "Allow 2 controllers and 1 port, as in the records. The link stays closed until site staff open it for a named job and time. It ends at a jump host, a computer in its own zone that relays and records each session. Each person has a login with a second factor.",
     "The vendor says the controllers must reach its cloud directly for updates. Agree?",
     "No. Bring each update to a server in that separate zone. Check that it is genuine, try it on a spare controller, then install it in a planned stop with a tested backup. The plant must keep running if the outside link is cut."],
    ["A transmitter reads half scale","23.4",
     "A linear 4–20 mA transmitter represents 0–160 kPa. Its measured current is 12 mA, while the display says 96 kPa. What conversion might explain the discrepancy?",
     "Subtract the 4 mA live zero and divide by the 16 mA span. The fraction is 8/16, giving 80 kPa. Scaling from zero to 20 mA instead produces 12/20 × 160 = 96 kPa. That is a hypothesis to check at the channel and display.",
     "Which data would distinguish two scaling mistakes?",
     "Compare raw counts, configured channel range, engineering units and display scaling at simulated low, midpoint and high values. Offset and slope errors leave different patterns."],
    ["A PLC misses a pulse","32.9",
     "A controller samples an input image every 10 ms. A part sensor can produce a 3 ms pulse. The process is slow, yet parts disappear from the count. Why?",
     "A 3 ms pulse can begin and end between consecutive image updates. Check the module’s input filter and update interval as well as the program scan. A slower average part rate does not lengthen individual pulses.",
     "Would a software edge detector solve it?",
     "Only if an asserted sample reaches the program. Evaluate a capture latch or hardware counter with a defined acknowledgment, minimum pulse width and maximum event rate."],
    ["The controller winds up","3.15",
     "An actuator is limited to 100%. A simulated temperature loop demands 140% for thirty seconds and keeps heating after the error changes sign. What would you inspect?",
     "Trend the requested output, limited output, error and integrator separately. Persistent error during saturation can accumulate an integral term. Compare with thermal lag and sensor delay before attributing all overshoot to windup.",
     "How would you review a proposed fix?",
     "Test clamping or back-calculation in the model with saturating and unsaturated steps. Check recovery, disturbance rejection and manual-to-automatic transfer with the same actuator limits."],
    ["The pressure reading stops at 80","25.12",
     "A 4 to 20 mA transmitter spans 0 to 100 psi and needs at least 12 V. The supply is 23.4 V. Someone added a 120 Ω indicator to a 560 Ω loop. Readings now stop rising near 80 psi. Why?",
     "The loop has 23.4 − 12 = 11.4 V to spend. At 560 Ω that allows 20.4 mA. At 680 Ω it allows only 16.8 mA, which is 80 psi. Below that the reading is still right.",
     "Could you rescale the controller input?",
     "No. The current stops changing, so the information is gone. Remove the indicator or raise the supply within ratings. To confirm, look for 12 V across the transmitter at the flat point."],
    ["Halving the gain makes the cycle slower","26.8",
     "A loop’s flow sits flat 1.5% off setpoint for 6 minutes while the proportional-integral (PI) controller output ramps 1.8%. Then flow jumps 3% and the pattern reverses. The overall gain is 0.4. Would halving it help?",
     "No. Flat flow under a moving output suggests a sticking valve. It frees after 3.0%: the 1.8% ramp plus the instant 0.4 × 3 = 1.2% when flow jumps. Half the gain makes that 0.6% and the ramp 0.15% a minute. The other 2.4% takes 16 minutes. The cycle slows but stays.",
     "What test would settle it?",
     "Hold the output in manual, with operations’ agreement. If cycling stops, step it both ways and look for a dead band. If not, look upstream."],
    ["As safe as before","11.16",
     "A mechanical power press gets a new controller. The contract says “as safe as before”. Breaking the light curtain, 17 inches from the hazard, stops the press. Stopping time rose from 0.24 s to 0.31 s. Do you release it?",
     "No. The U.S. press rule assumes a hand speed of 63 in/s. It needs 63 × 0.31 = 19.5 inches, so the curtain is 2.5 inches too close. Keep the press locked out. Replace the phrase with a maximum stopping time and test method.",
     "The vendor quotes 0.28 s with a faster card. Enough?",
     "No. That needs 17.6 inches. The rule needs under 0.27 s, and other standards add more. Measure repeated stops and use the slowest."],
    ["A spare wire shows 58 volts","37.5",
     "A spare wire runs beside a live 120 V, 60 Hz wire for 100 ft. Both of its ends are open. A meter with 5 MΩ and 100 pF inside shows 58 V AC. Assume 20 pF per foot to the live wire and the same to ground. Does something feed the wire?",
     "The reading does not prove it. Each capacitance is 2,000 pF. With the 100 pF of the meter, the divider gives 120 × 2,000 ÷ 4,100 = 58.5 V, and the 5 MΩ lower it to 58 V. Measure again with low impedance, such as 3 kΩ. A ghost voltage falls to about 0.3 V. A live wire can read that low too, if the ground at the black probe is broken. So treat the wire as live, whatever the display shows.",
     "With 3 kΩ, the meter shows 57 V. What now?",
     "Something feeds the wire. The capacitance passes only 90 µA, but 57 V across 3 kΩ takes 19 mA. Treat the wire as live. A qualified person has to find the source."]
  ]],
 ["radio","RF systems and test","rf",[
    ["Discussion","RF validation engineers · S-parameters and amplifier behavior","https://www.reddit.com/r/rfelectronics/comments/1ffbte2"],
    ["Discussion","RF engineering · interviewer discussion of test fundamentals","https://www.reddit.com/r/rfelectronics/comments/12mg3z5"],
    ["Technical reference","Rohde & Schwarz · what 4,096-point signals demand from a radio","https://www.rohde-schwarz.com/sa/applications/verify-radio-performance-of-ieee-802.11be-devices_56279-1223744.html"]
  ],[
    ["Four times the points","21.13",
     "A new Wi-Fi mode picks each symbol from 4,096 constellation points (combinations of amplitude and phase) instead of 1,024, with the same bandwidth and coding. A product brief promises four times the data rate. What rate should you expect, and how much more signal does it need?",
     "Bits per symbol go from 10 to 12, since 2¹⁰ = 1,024 and 2¹² = 4,096, so the rate rises 20%. At the same average power the points sit closer together. An equal error rate needs about 10 log 4 = 6 dB more signal-to-noise ratio. That is four times the power, or half the distance in free space. In Wi-Fi 7 the transmitter’s own error must be 38 dB below its signal.",
     "Count only receiver noise. A link has a signal-to-noise ratio of 39 dB at 5 m. The new mode needs 38 dB and the old one 32 dB. How far does each reach in free space?",
     "Free-space signal falls 6 dB per doubling of distance. The new mode has 1 dB to spare, a factor of 1.12 in distance, and reaches 5.6 m. The old mode has 7 dB to spare, a factor of 2.24, and reaches 11.2 m."],
    ["Rain on a satellite link","21.7",
     "Radio engineers state noise power as a temperature. A satellite terminal has 60 K from its antenna in clear sky and 90 K from its receiver. Heavy rain adds 3 dB of path loss, so the link budget subtracts 3 dB. Treat the rain as an absorber at 290 K. What was missed?",
     "Rain that absorbs also radiates noise. A 3 dB loss lets half the sky noise through and adds half of 290 K. The antenna now sees 60 K ÷ 2 + 290 K ÷ 2 = 175 K. System noise rises from 150 K to 175 + 90 = 265 K, which is 10 log(265 ÷ 150) = 2.5 dB. The link loses 3 + 2.5 = 5.5 dB, not 3 dB.",
     "What does this rain cost a 300 K receiver?",
     "System noise goes from 360 K to 475 K, only 1.2 dB, so the total is 4.2 dB. The same rain costs a quiet receiver more."],
    ["Nine decibels below saturation","21.12",
     "A power amplifier saturates at 40 dBm (10 W) with 50% efficiency. The signal’s peaks are 9 dB above its average, so average output is 31 dBm. The thermal budget assumes 50%. What is the heat if efficiency falls in proportion to output voltage, as in an ideal class B stage?",
     "Average output is 1.26 W. At 9 dB below saturation the voltage is 0.355 of full, so efficiency is 0.355 × 50% = 17.7%. DC input is 1.26 ÷ 0.177 = 7.1 W and heat is 7.1 − 1.26 = 5.8 W. The budget assumed 1.26 W of heat. This treats the amplifier as if it sat at its average power, which is a first estimate.",
     "An ideal Doherty amplifier is back at peak efficiency 6 dB below saturation. Does it meet the thermal budget?",
     "No, but it is better. Below that point efficiency again falls with voltage, so at 9 dB it is about 35.5%. Heat is 2.3 W, still 1.8 times the budget. Reduce the peaks, or measure DC input with the real signal."],
    ["A return-loss sign error","21.6",
     "A calibrated network analyzer reads S11 = −10 dB at a 50 Ω reference plane. What fraction of incident power is reflected?",
     "S11 in dB equals 20 log₁₀ of the reflection coefficient magnitude. Its magnitude is about 0.316. Squaring gives a 0.10 power fraction. The corresponding positive return loss is 10 dB.",
     "Does the remaining 90% all radiate from an antenna?",
     "No. Accepted power can also become heat. Separate mismatch from radiation efficiency and account for loss between the calibration plane and antenna."],
    ["Where is compression?","21.8",
     "A power amplifier has 20 dB small-signal gain. At 0 dBm input you measure 19 dBm output at the calibrated device planes. What have you observed?",
     "The linear prediction is 20 dBm, so the measured point is 1 dB below extrapolation. If this is the first such crossing on the sweep, the input compression point is 0 dBm and the output compression point is 19 dBm.",
     "How do you rule out the analyzer?",
     "Repeat with known extra attenuation after the device and correct for it. Confirm the source power at the input plane and compare corrected sweeps at different analyzer levels."],
    ["A passive loss moves ahead of the amplifier","21.7",
     "A 3 dB passive loss at the reference temperature feeds a 2 dB noise-figure amplifier. Assume matched stages. What is their combined noise figure?",
     "In linear units the passive stage has loss L, gain 1/L and noise factor L. The cascade is L + (F₂ − 1)L = LF₂, hence 5 dB in this order.",
     "What changes if the amplifier comes first?",
     "The loss contribution then divides by amplifier gain in the cascade formula. Check input overload and linearity as well as noise before moving the gain stage."],
    ["A station that is not there","21.18",
     "A radio stick makes 2.4 million pairs of I and Q a second, and its oscillator is at 98.1 MHz. The program shows a station at 97.1 MHz, but nobody transmits there. You change the rate to 2.0 million pairs, and the station jumps to 97.5 MHz. Where is the station really, and how can you tell?",
     "A real station keeps its frequency when the rate changes. This one moved up by 0.4 MHz, as much as the rate went down, so it is folded. The slice is as wide as the rate, and a station beyond one edge comes back at the other. Adding one slice gives its true place: 97.1 + 2.4 = 99.5 MHz, and also 97.5 + 2.0 = 99.5 MHz.",
     "Can a filter in the program remove it?",
     "No. The program gets only the finished pairs, and in them the folded station looks like a real one at that place. The filter has to act before the stick thins its numbers out to 2.4 million pairs a second. You can also move the oscillator up until the station lies inside the slice."]
  ]],
 ["battery","Battery and pack validation","bms",[
    ["Discussion","Formula SAE team · load sag and cell characterization","https://www.reddit.com/r/FSAE/comments/1dmtio4"],
    ["Technical reference","Analog Devices · how fuel gauges estimate charge","https://www.analog.com/en/resources/glossary/battery-fuel-gauge.html"],
    ["Technical reference","University of Pisa · rest voltage of LFP cells depends on the path (2013)","https://arpi.unipi.it/retrieve/e0d6c92c-094c-fcf8-e053-d805fe0aa794/IECON2013hysteresis.pdf"]
  ],[
    ["The flat part of the curve","15.1",
     "An LFP (lithium iron phosphate) cell rests at 3.290 V at 30% charge and 3.320 V at 70%. The gauge reads voltage within ±5 mV. After a long rest, how well does voltage alone tell the charge?",
     "The average slope is 30 mV over 40%, or 0.75 mV per percent. So ±5 mV means ±6.7% of charge. History matters more. In one published test the rest voltage was about 20 mV higher after charging than after discharging, which is 27% of charge here. Count the charge in and out, and reset the count at full charge, where the curve is steep.",
     "A nickel-based cell moves from 3.60 V to 3.90 V over the same range. How well does the same gauge do?",
     "That slope is 7.5 mV per percent, ten times steeper. The same ±5 mV now means ±0.7% of charge. A voltage reset after rest works well for this cell and poorly for LFP."],
    ["A bigger precharge resistor","25.18",
     "An 800 V pack charges 1,000 µF of inverter capacitance through a 40 Ω precharge resistor before the main contactor closes. The resistor runs hot. A colleague doubles it to 80 Ω to halve the heat. Does that work?",
     "No. Charging a capacitor from a fixed voltage puts ½CV² into the resistor whatever its value. That is ½ × 1,000 µF × (800 V)² = 320 J each time. The 80 Ω part halves the peak power from 16 kW to 8 kW but needs 240 ms instead of 120 ms (three time constants) to reach 95%.",
     "A fault leaves the inverter input shorted. What does the resistor see?",
     "A steady 16 kW with 40 Ω. One second is 16 kJ, 50 times a normal precharge. The controller must check that the voltage rises on time and stop if it does not. Stopping at 120 ms limits the energy to 1.9 kJ."],
    ["How many cells for 1,500 V?","15.7",
     "A storage string uses LFP cells with 3.2 V nominal, 3.65 V full and 2.5 V empty. The inverter and switchgear are rated for at most 1,500 V DC. The plan has 468 cells in series, from 1,500 ÷ 3.2. What is wrong?",
     "The limit applies at full charge. 468 cells reach 468 × 3.65 = 1,708 V, which is 208 V too high. Dividing 1,500 by 3.65 gives at most 410 cells, for 1,496.5 V full, 1,312 V nominal and 1,025 V empty. Leave room for measurement error too, with fewer cells or a lower charge limit per cell.",
     "One 410-cell string delivers 250 kW. What current must the cables carry?",
     "Power is fixed, so current peaks at the lowest voltage: 250 kW ÷ 1,025 V = 244 A, against 167 A at full charge. Size cables, fuses and the inverter for the 244 A end, which is 46% higher."],
    ["A cell sags under a pulse","15.7",
     "A recorded 15 A increase in discharge current coincides with a terminal drop from 3.76 V to 3.55 V. What resistance does that imply?",
     "The observed step ratio is 0.21 V divided by 15 A, giving 14 mΩ at that sampling delay. It is an apparent path resistance. Contact loss, sensing location, temperature and electrochemical response affect it.",
     "Why might a value measured one second later differ?",
     "Slower polarization contributes at longer times. Align current and voltage records and compare steps at matched state of charge, temperature, pulse length and sense points."],
    ["The charge estimate drifts overnight","15.1",
     "A 2 Ah pack is actually idle. Its gauge reports a constant extra 5 mA discharge. With no correction, how far does the indicated state of charge drift in 12 hours?",
     "The phantom discharge integrates to 60 mAh. Relative to 2000 mAh usable capacity, the indicated state falls by three percentage points. This assumes a fixed capacity estimate and no intervening recalibration.",
     "What would separate sensor bias from a real load?",
     "Compare an independent current measurement with raw gauge data during known idle intervals. Check sleep transitions, sampling cadence, offset versus temperature and any periodic wake current."],
    ["One series cell runs out first","15.7",
     "Four series cells start full. Three can each deliver 3.0 Ah and one can deliver 2.7 Ah at the stated rate and limits. What charge can the string deliver without bypass?",
     "Every series cell carries the same current. The first cell to reach its discharge limit ends the usable interval, giving at most 2.7 Ah under the stated assumptions. The series connection increases voltage.",
     "Will balancing restore 3.0 Ah to the weak cell?",
     "Balancing can correct charge imbalance. It cannot reverse lost capacity. Compare matched full-cycle records and voltage sag before distinguishing imbalance from aging."]
  ]],
 ["systems","Systems engineering and integration","sys",[
    ["Practice guide","Ohio State Engineering Career Services · technical case interviews","https://www.ecs.osu.edu/news/2026/04/technical-and-case-interviews-guide-prepare"],
    ["Practice guide","Minnesota State University · electrical interview practice","https://mankato.mnsu.edu/university-life/career-development-center/student-and-alumni-career-resources/jobs-and-internships/Interviewing/interview_and_question_types/practice-interview-questions/electrical-engineering-questions/"],
    ["Discussion","ECE engineers · whiteboarding and project ownership","https://www.reddit.com/r/ECE/comments/p36g9n"],
    ["Practice guide","Anthropic · no AI in live interviews unless stated","https://www.anthropic.com/candidate-ai-guidance"],
    ["Practice guide","Canva · AI tools expected in technical interviews","https://www.canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews/"]
  ],[
    ["The assistant’s answer looks finished","18.1",
     "The interviewer allows an AI assistant. It says a 2,000 mAh battery runs a sensor for 20,000 hours, because the average current is 0.1 mA. The sensor draws 10 mA for 1% of the time and 50 µA asleep. Do you accept the answer?",
     "No. Test a limit first. With no wake-ups that method gives infinite life, but sleep alone empties the battery in 40,000 hours. A term is missing. The average is 0.01 × 10 + 0.99 × 0.05 = 0.1495 mA, or about 13,400 hours. Aging and cold will shorten that. Say what the tool gave, what you checked and what you changed.",
     "Nobody said whether such tools are allowed. What do you do?",
     "Ask before using one. Published rules differ. Anthropic bars AI in live interviews unless it says otherwise. Canva expects software candidates to use it. If a tool is allowed, be ready to explain its output."],
    ["Two supplies and one fan","31.9",
     "A shelf has two power supplies and either can carry the load. Each fails in a year with probability 2%. Both sit behind one fan, which fails with probability 0.5% per year and overheats both. How likely is a loss of power?",
     "Independent supplies would give 0.04%. But the fan removes both at once. Losing power takes a failed fan or two failed supplies: 0.005 + 0.995 × 0.0004 = 0.54%. That is 13.5 times as much, and the fan causes 93% of it.",
     "What does a second fan change if either can cool alone?",
     "Both fans fail with probability 0.0025%, so the total is 0.0425%. Then look for the next shared cause: one input feed, one firmware version, one maintenance step. These figures assume that nothing is repaired within the year."],
    ["What a FIT rate means","31.9",
     "A power module is rated at 200 FIT, which means 200 failures per billion device hours. That is a mean time between failures of 571 years. A data hall runs 50,000 modules around the clock. How many fail per year?",
     "At a constant rate, multiply rate, hours and units: 200 × 10⁻⁹ × 8,760 h × 50,000 = 88 failures per year, about one every four days. The 571 years only restates the rate. No module is built to last that long. Stock spares and plan to swap modules without a shutdown.",
     "A rack stops if any of its 100 modules fails. What is the chance of a year with no stop?",
     "The expected count is 100 × 200 × 10⁻⁹ × 8,760 = 0.175. The chance of none is exp(−0.175) = 84%. About one rack in six stops each year unless a spare module covers the failure."],
    ["A requirement nobody can test","11.16",
     "A review document says the unit must start quickly at low temperature. Rewrite it so two independent teams would reach the same result.",
     "Define the temperature and soak, supply profile, start edge, observable ready signal, deadline, allowable failures and sample plan. For a hypothetical bench example, measure from a defined supply crossing to the first valid frame, with an agreed 200 ms maximum.",
     "Which ambiguity would you resolve before signing?",
     "Agree on what makes the first frame valid, timestamp uncertainty and the permitted configuration. Record unexpected resets and timeouts instead of silently excluding them."],
    ["Separate a board change from a software change","31.3",
     "A new board and a new firmware image arrive together. The old combination works. The new combination fails. What is the smallest useful comparison matrix?",
     "If both images are compatible, cross two boards with two images to form four combinations. Reproduce the two known corners and add both mixed pairs. Keep fixture, workload and initial state controlled. Repeat over multiple units before generalizing.",
     "Only the new board with new firmware fails. Who owns the bug?",
     "The pattern suggests an interaction. Compare interface timing, pin configuration and configuration assumptions across both mixed pairs. Assign ownership after locating the first violated contract."],
    ["A passing demo with no margin","11.15",
     "A requirement limits latency to 10.0 ms. The observed worst case is 9.8 ms and the stated absolute measurement error bound is 0.4 ms. What would you report?",
     "The bounded interval extends to 10.2 ms. The test by itself cannot establish compliance under a conservative worst-case rule. Separate measurement error from run-to-run variation and check the agreed acceptance rule.",
     "What would make the evidence stronger?",
     "Use a common timebase, characterize fixed measurement delay, reduce the error bound and test relevant operating corners. Report sample size and any missed events."]
  ]],
 ["silicon","Silicon validation and production test","perf",[
    ["Candidate account","ECE candidate · measurement bandwidth and debug scenarios","https://www.reddit.com/r/ECE/comments/iwmpw7"],
    ["Discussion","ECE · FPGA validation and board bring-up preparation","https://www.reddit.com/r/ECE/comments/1r60g9m/4hr_microchip_fpga_validation_interview/"],
    ["Practice guide","Ohio State · explaining technical decisions","https://www.ecs.osu.edu/news/2026/04/technical-and-case-interviews-guide-prepare"],
    ["Technical reference","NIST e-Handbook 7.2.4.1 · confidence intervals for a proportion","https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm"],
    ["Discussion","Hardware engineers · sample size for a reliability test (2021)","https://www.hardwareinterviews.fyi/t/how-do-you-calculate-the-correct-sample-size-for-reliability-testing/282"],
    ["Practice guide","Northeastern University · explaining your process in technical interviews","https://careers.northeastern.edu/resources/interview-type-technical/"],
    ["Technical reference","UT Austin, Y. Kim and L. K. John · code patterns that make a chip's supply resonate","https://utw10244.utweb.utexas.edu/pubs/young_islped11.pdf"],
    ["Practice guide","Siemens · thinking aloud and clarifying questions (2025)","https://blogs.sw.siemens.com/academic/engineering-interview-tips-for-students-or-early-career-engineers/"]
  ],[
    ["Twelve good dies in a stack","31.9",
     "A memory stack bonds 12 dies (bare chips). Of the dies that pass wafer test, 2% are in fact bad, and one bad die scraps the stack. What fraction of stacks is good? What die quality gives 95%?",
     "Every die must be good, so multiply: 0.98¹² = 78.5%. For 95%, each die must be good with probability 0.95 to the power 1/12, or 99.57%. So at most 0.43% bad dies may pass. A scrapped stack usually wastes 11 good dies too, which pays for harder tests before bonding.",
     "Each of the 11 bonds also fails 0.5% of the time. What fraction is good now?",
     "Multiply again: 0.785 × 0.995¹¹ = 74.3%. Bad dies often come in groups, which breaks the independence assumed here. Spare connections and repair after each bonding step recover some stacks."],
    ["A hundred readings after a voltage step","31.6",
     "A lab script steps a chip’s supply from 0.80 V to 0.90 V and waits 10 ms. It then reads the frequency of a ring oscillator, a speed monitor on the chip, 100 times in quick succession. The rail settles with a 10 ms time constant. Frequency changes 0.2% per mV. How wrong is the average?",
     "After one time constant, 100 mV × e⁻¹ = 36.8 mV of the step is still missing. At 0.2% per mV the reading is about 7.4% low. Averaging removes random noise, not a shared offset. Reaching 0.1 mV takes ln 1,000 = 6.9 time constants, or 69 ms. Better still, read the rail back and start when it has settled.",
     "A new board has four times the capacitance on that rail. What does the same script report?",
     "The time constant is 40 ms, so 77.9 mV is missing and the reading is 15.6% low. The data would wrongly show slower chips on the new board."],
    ["A cold boot fails on one lot","23.3",
     "A board passes warm reset but sometimes fails cold boot with a new silicon lot. What do you capture before requesting a silicon change?",
     "Align rail ramps, power-good, clock settling, reset release and the first boot transaction on passing and failing runs. Control the off interval, firmware, temperature and fixture. Cross boards and lots where possible and locate the first divergence.",
     "The failure follows the lot. Is that enough to claim a defect?",
     "Compare actual interface margins with guaranteed specifications. A lot shift can expose a marginal board or sequencing assumption even when each component still meets its limits."],
    ["A scope makes the edge look slow","10.1",
     "A measured transition is 1.0 ns. The scope and probe together contribute 0.8 ns. Assuming independent Gaussian-like responses and the same rise-time convention, estimate the source rise time.",
     "Using the root-sum-square approximation, the estimate is √(1.0² − 0.8²) = 0.60 ns. This is sensitive to error because the measured rise is near the instrument response.",
     "When would you reject this estimate?",
     "A nonpositive radicand, ringing, different rise-time definitions or significant probe loading breaks the inference. Compare a better-characterized or faster measurement path."],
    ["A production screen loses yield","24.10",
     "A tester passes 980 of 1000 devices on first attempt. Fifteen of the twenty rejects pass on repeat. What numbers belong in the report?",
     "First-pass yield is 98%. If the retest rule permits those recoveries, cumulative yield is 995/1000 or 99.5%. The recovery fraction among first failures is 75%. Preserve the original failures and device identities.",
     "Why investigate if cumulative yield looks good?",
     "Repeat success could hide contact intermittency, temperature dependence or a marginal part. Correlate failures with socket, site, lot and raw measurement distance to the limit."],
    ["Sixty clean starts close a bug","31.9",
     "A board failed 1 in 40 cold starts. After a firmware change, the next 60 starts pass and a teammate closes the bug. Do you agree?",
     "Not yet. With no fix at all, 60 clean starts would still happen 22% of the time (0.975⁶⁰). Getting that below 5% takes 119 clean starts under the failing conditions. I also want a mechanism, such as a measured reset margin that the change improved.",
     "The 1 in 40 came from 2 failures in 80 starts. Is 119 enough?",
     "Maybe not. If the true rate were 1 in 80, I would need 239. I would alternate old and new firmware on the same boards. A measured margin convinces me sooner."],
    ["It fails in the middle of the frequency range","30.3",
     "A processor fails at 427 MHz but passes at 400 and 450. The failing code repeats a current burst every six clocks. The supply model shows 50 pH feeding 100 nF on the die. The lead wants to raise the 0.90 V supply by 50 mV and ship. Your call?",
     "Hold it. A slow path would fail at 450 too. The burst repeats at 427/6 = 71 MHz, which matches 1/(2π√(LC)). That suggests supply resonance. At 427 MHz a five-clock burst should make the failure vanish.",
     "It does. Is 50 mV now the fix?",
     "No, a stopgap. It adds 11% dynamic power. Check voltage and temperature limits and other burst lengths, then ship only with measured margin."]
  ]]
];
const interviewHow='Answer each case aloud before you open the model answer under Compare your reasoning. Then take the follow-up. EE Review wrote the questions and chose the numbers. The links under Sources for this topic support many of the themes and facts.';
function interviewTopic26(r){
 const byRole={t1:"protection",sub:"protection",scada:"protection",analog:"analog",mixed:"analog",instrument:"analog",music:"analog",pmic:"conversion",
  chip:"digital",rtl:"digital",fpga:"digital",physical:"digital",dft:"digital",powercontrol:"conversion",test:"board",bring:"silicon"};
 const byField={hardware:"board",silicon:"silicon",grid:"planning",embedded:"firmware",conversion:"conversion",control:"automation",battery:"battery",radio:"radio",system:"systems"};
 return byRole[r.id]||byField[r.discipline]||"systems";
}
// A value and its unit stay on one line.
const caseText=text=>examText(text).replace(/(\d) (?=(?:[fpnµmkMG]?(?:V|A|W|Ω|F|H|Hz|s|J|C|Ah|B|S\/s|b\/s)|MVAr?|MW·s|dBm?|kPa|psi|K|m|h|FIT)(?![\p{L}\d]))/gu,'$1\u00a0');
function roundList26(key){
 const [,label,,sources,cases]=interviewSets.find(set=>set[0]===key);
 const esc=caseText;
 return cases.map(([name,lesson,prompt,answer,follow,second],i)=>
  '<details class="case26"><summary><small>'+String(i+1).padStart(2,"0")+'</small>'+esc(name)+'</summary>'+
  '<p>'+esc(prompt)+'</p>'+more('Compare your reasoning',esc(answer))+
  '<details><summary>Follow-up question</summary><p>'+esc(follow)+'</p>'+more('Check the follow-up',esc(second))+'</details>'+
  '<div class="mini">Review the concept</div>'+chapter(lesson)+'</details>').join("")+
  '<details class="refs26"><summary>Sources for this topic</summary><p>These links explain the themes behind the practice. Candidate accounts are unverified recollections. Discussions can include suggestions from people preparing for interviews. Some newer themes come from job postings read in December 2026. They are not linked, because postings expire.</p>'+
  sources.map(([kind,topic,url])=>'<div><span>'+esc(kind)+'</span><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(topic)+'</a></div>').join("")+'</details>';
}
function interviewBank26(r){
 const key=interviewTopic26(r),[,label,home]=interviewSets.find(set=>set[0]===key);
 // A grid team without cases of its own says which team they come from.
 const near=gridTeams.some(team=>team[0]===r.id)&&home!==r.id;
 return '<section id="interview26" class="eshort" aria-labelledby="bank-title26"><h3 id="bank-title26">Practice by topic</h3>'+
  '<p>'+interviewHow+(near?' The list opens with '+label.toLowerCase()+', the closest topic for this path.':"")+'</p>'+
  '<label class="path-picker"><span>Practice topic</span><select id="round-topic26">'+interviewSets.map(([id,label])=>'<option value="'+id+'" '+(id===key?'selected':'')+'>'+examText(label)+'</option>').join("")+'</select>'+ico("next")+'</label>'+
  '<div id="round-list26">'+roundList26(key)+'</div></section>';
}
const prepLessons=CURRICULUM.modules.flatMap(m=>m.lessons.filter(l=>l.title.startsWith("Interview Prep")).map(l=>m.id+"."+l.id));
function interviewsPage(){
 const at=interviewSets.findIndex(set=>set[0]===state.round);
 if(at<0)return title("Interviews")+'<p>Pick a topic. Each case has a question to answer aloud, a model answer and a follow-up. The first cases in each topic are the newest. Many cover recent work, such as 800 V server racks, battery plants on the grid and firmware updates in the field.</p>'+
  '<div class="fields eshort">'+interviewSets.map(([key,label,,,cases])=>btn("round-"+key,'<span><b>'+examText(label)+'</b><small>'+cases.length+' cases</small></span>'+ico("next"),"field")).join("")+'</div>'+
  '<section class="dest"><h2>By career path</h2><p>Choose a role to try a question from that field. Explain your decision aloud, compare your reasoning and open the linked lesson to check the details.</p><label class="path-picker"><span>Career path</span><select aria-label="Choose a career path"><option value="" disabled selected>Choose a career path</option>'+
  catalog.slice().sort((x,y)=>x.name.localeCompare(y.name)).map(r=>'<option value="question-'+r.id+'">'+r.name+'</option>').join("")+'</select>'+ico("next")+'</label></section>'+
  '<section class="dest"><h2>Interview Prep lessons</h2><p>'+prepLessons.length+' lessons of the course collect interview questions on one subject each.</p>'+prepLessons.map(chapter).join("")+'</section>';
 const [key,label]=interviewSets[at],next=interviewSets[(at+1)%interviewSets.length];
 return '<div class="etrail">'+btn("interviews","Interviews")+ico("next")+'<b>'+examText(label)+'</b></div>'+title(examText(label))+
  '<p>'+interviewHow+'</p>'+
  '<section id="interview26"><div id="round-list26">'+roundList26(key)+'</div></section>'+foot(back("interviews","All interview topics"),go("round-"+next[0],"Next: "+examText(next[1])));
}
const projectName=r=>tracks[["t0","t1","t2"].indexOf(r.id)]?.[10]||r.name;
function projectsPage(){
 return title("Projects")+'<p>There is one project for each career path. Open a group to see what each project asks you to do or hand in.</p><div class="unitWrap">'+
  Object.entries(disciplines).map(([id,[name]])=>{
   const rows=catalog.filter(r=>r.discipline===id);
   return '<details><summary>'+name+' <span class="enote">'+rows.length+' projects</span></summary><div class="path-list">'+rows.map(r=>btn("task-"+r.id,'<span><b>'+projectName(r)+'</b><small>'+r.task+'</small></span>'+ico("next"),"routebtn")).join("")+'</div></details>';
  }).join("")+'</div>';
}
// Original practice cases. Each row has a lesson, a question and answer, then a follow-up and answer.
const careerCases={
 "pcb":["29.1","A fast clock now crosses a gap in its reference plane. The trace length stayed the same. Why might a nearby sensor pick up more noise?","Trace the return current as well as the clock. The gap can force the return around its edge and enlarge the loop. That can couple more magnetic flux into the sensor wiring.","How would you isolate the effect of the gap?","Compare otherwise identical boards with and without the gap. Keep the clock trace, sensor wiring, edge rate and probe positions fixed."],
 "instrument":["1.1","A sensor gives 40 mV with no load. Its source resistance and the instrument input resistance are both 10 kΩ. What should the instrument read?","The two resistances divide the voltage equally. The input sees 20 mV. Check the input resistance before changing the gain calibration.","What if the instrument input rises to 90 kΩ?","It now takes 90 of the total 100 kΩ, so the reading rises to 36 mV. The source voltage has stayed the same."],
 "audio":["16.16","A crossover for 8 Ω works correctly with an 8 Ω resistor. With the real woofer, too much treble gets through. What do you check?","Measure the impedance of the woofer at low and at high frequencies. It rises in the treble. Behind the coil of the crossover, the woofer then keeps a larger share of the voltage than the resistor did. A compensation network keeps the impedance flat. It is a resistor and a capacitor in series, connected in parallel with the woofer. Calculate the coil again for the new load.","How would you show that the change works without trusting your ears?","Measure the voltage across the woofer at several frequencies, before and after the change. Plot both next to the curve for the 8 Ω resistor. Check the temperature of the added resistor too, because it turns power into heat."],
 "music":["39.2","The filter of a synthesizer has four equal low-pass stages. A resistor RQ leads the output back to the input, and the feedback is r = 100 kΩ ÷ RQ. At the end of the Resonance knob, RQ is 25.6 kΩ. One instrument of a new batch whistles at this setting, even when nobody plays. What do you check?","I measure RQ with the knob at its end, and then the 100 kΩ resistor. Together they set the feedback r. At the cutoff, each stage delays the wave by 45°. Four stages turn it upside down and leave a quarter of its height. The filter subtracts this wave from the input, so the two add up. At r = 4, the wave keeps going without an input. The design stops at 100 ÷ 25.6 = 3.91, only 2% below that. If RQ is 5% too low, 24.3 kΩ, r is 4.12 and the filter whistles.","How would you show that the tone comes from the filter and not from an oscillator?","I disconnect the oscillators from the input of the filter. The tone stays. Then I turn Cutoff, and the pitch of the tone moves with it. When I turn Resonance down a little, the tone dies away."],
 "avionics":["10.13","A payload test calls for ten minutes at the target board temperature. The chamber reached its setpoint ten minutes ago. Is the dwell complete?","Pull the board sensor record. The board can lag the chamber, so the chamber timestamp alone cannot establish how long the board spent in the specified band.","The board entered the band four minutes after the chamber and stayed there. How much dwell counts?","Six minutes count. Record both timestamps, the sensor location and the allowed band alongside the result."],
 "emc":["22.6","An emissions peak moves when you rearrange a cable. What would you record before comparing two revisions of the board?","Photograph the cable route and record the terminations, orientation and operating mode. Current on the cable can make it radiate. Changing the route between runs can mask a board change.","How would you check whether the route alone explains a 2 dB difference?","Test the same board with both routes, returning to the original route between trials. Compare the spread with 2 dB before attributing the change to the board."],
 "safe":["9.12","A task hangs in a fault injection test, yet a timer interrupt keeps servicing the watchdog. Why didn’t the watchdog reset the system?","The timer still runs while the task has stopped. Record a fresh completion from each required task before authorizing the next watchdog service. Clear those records each cycle.","Would a windowed watchdog alone catch this hang?","A service pulse inside every allowed window can still hide a stalled task. Repeat the injection and capture task completions, service pulses and the reset signal together."],
 "medical":["2.2","A simulated bridge drives both inputs of a sensor amplifier up by 1 V together. The differential input stays fixed. What should happen at the output?","An ideal amplifier rejects the common change. With a real device, check the input range and output headroom first. Then compare the measured output shift with the allowed error.","The gain is 100 and the output moves 2 mV. What equivalent input change does that represent?","Divide the shift by the differential gain. The result is 20 µV. Check the simulator for any unintended differential change before assigning the error to the amplifier."],
 "rtl":["32.8","Two pipeline stages need 3 ns and 5 ns from launch through setup. Both clocks arrive together. Can the pipeline accept a word every 4 ns?","The slower stage needs 5 ns. It misses the deadline by 1 ns even though the average is 4 ns. Check the longest path between each pair of registers.","Would moving 1 ns of logic from the slow stage to the fast one solve it?","Both paths would just meet 4 ns in this model. That leaves no margin for extra routing or timing uncertainty. Check hold on the new short paths too."],
 "analog":["13.1","A linear regulator has 3.6 V at its input and a 3.3 V target. The required headroom at peak load is 0.4 V. Can you guarantee regulation?","Only 0.3 V is available. That falls 0.1 V short. The headroom requirement tells us where the guarantee ends, but it does not predict the exact voltage in dropout.","At 4.3 V input and 0.5 A load, how much power does the pass device dissipate?","With the output regulated at 3.3 V, the pass device loses 1 V at 0.5 A and dissipates 0.5 W. This ignores the regulator’s own supply current."],
 "physical":["32.8","A path has a setup shortfall of 60 ps and a hold margin of 40 ps. The receiving clock edge moves 80 ps later. What happens?","With data delays unchanged, setup gains 80 ps and ends with 20 ps to spare. Hold loses 80 ps and now misses by 40 ps.","Could any delay of that clock alone satisfy both checks?","Setup needs at least 60 ps of delay, but hold permits only 40 ps. Look for a change to the data paths and check both limits again."],
 "dft":["32.10","A scan test detects 920 of 1,000 modeled faults. The report drops 50 undetected faults from its denominator. Why does coverage appear to rise?","The same patterns still detect 920 faults. That is 92% of the full list and about 96.84% of the reduced list. Show both counts and justify each exclusion.","What would establish that a new pattern actually improved coverage?","Keep the original model and fault list fixed. Identify faults the new pattern detects that the earlier set missed. Count each fault once."],
 "ate":["31.9","Five of 100 devices fail the first test. You retest all five once and four pass. Which failure rate belongs in the report on the first pass?","Report 5% for the first pass. The final reject fraction under that retest rule is 1%. Keep both readings and the tester identifier for each device that changed from fail to pass.","Can you count the five repeats as five more independent devices?","The same five devices account for all the repeats. The results show how often those failures changed on retest. They cannot establish repeatability across the entire lot."],
 "yield":["31.18","Reported yield falls after a fixture change. How would you test whether the parts got worse?","Remeasure the same parts on both fixtures in mixed order. Include parts near both limits. Compare the shift in each pair and the spread of repeated readings.","What if the average difference is almost zero?","A noisier fixture can still push more readings past either limit. Compare the spread on each fixture for individual parts before pooling the results."],
 "fab":["31.18","Wafer A was measured on Monday and wafer B on Tuesday. B has a wider threshold voltage distribution. Can you blame the process?","Day and wafer changed together. Repeat the comparison over two days. On each day, measure devices from both wafers in mixed order. Include a stable reference and hold temperature and bias fixed.","Why repeat a measurement on one device at each location?","Repeated readings estimate measurement spread at that site. Comparing those repeats with differences between sites helps separate measurement noise from variation across the wafer."],
 "pkg":["10.7","In separate tests, two packages dissipate 3 W each on identical test boards at 40 °C ambient. Their measured thermal resistances from junction to ambient are 12 and 18 °C/W. What are the junction temperatures?","The rises are 36 and 54 °C. Adding ambient gives 76 and 94 °C at steady state. The cooler package has 18 °C more margin to the same limit.","Can you carry those temperatures over to a smaller board?","The board is part of the heat path. Recheck copper area, mounting and airflow, then repeat the comparison on the target assembly."],
 "stability":["27.38","A power flow converges after a fault clears in a simulation. Does that prove the generator stays in step?","The solution gives a possible operating point. During the fault the rotor can accelerate past the angle from which it could recover. Compare rotor speed and angle over time with the actual clearing sequence.","Why run the same fault with several clearing times?","A longer fault can leave more speed to lose. Bracket the change from recovery to loss of synchronism with the same starting power, inertia and final network."],
 "dist":["27.10","In a DC feeder model, a resistive line drops 3 V. The source voltage stays fixed. Local generation reverses the current at the same magnitude. What happens at the far end?","With the sending voltage fixed, the sign of the drop reverses. The far end now sits 3 V above the source. A check at peak demand alone would miss this case.","What would you add to study an actual AC distribution feeder?","Include line reactance, reactive power, voltage regulator settings and the combinations of demand and generation that actually occur together."],
 "inter":["27.0","A proposed generator exports 80 MW and 60 MVAr through one transformer. An early study compares 80 MW with a 90 MVA rating. What did it miss?","The winding carries current for both real and reactive power. For balanced sinusoidal operation, the square root of 80 squared plus 60 squared gives 100 MVA. That exceeds the stated rating.","Why check both signs of reactive power in a network model?","The same magnitude gives the same apparent power here, but changing from injection to absorption can change bus voltages and the reactive output required elsewhere."],
 "ops":["27.5","A dispatch study splits a transfer equally across two identical parallel lines. The network record shows one line out. What would you expect on the remaining line?","In this simple network, the remaining line carries the whole transfer if it can be maintained. An unchanged dispatch can therefore double the flow on that line.","Would the original voltage angles still give the same transfer?","With fixed voltage magnitudes and line reactances, the same angles give the same flow on each connected line. Losing one removes half the transfer at those angles. Solve again with the actual topology."],
 "ship":["27.25","The ship has enough generating capacity for a pump at full speed. Why might the bus voltage still dip during startup?","Starting current can greatly exceed running current. The voltage drop across the generator and cable impedances grows with it. Compare the starting current and bus voltage on the same timeline.","Why check acceleration time as well as the minimum voltage?","A lower starting voltage can reduce motor torque. A smaller dip can last longer if the pump accelerates more slowly."],
 "facility":["27.32","Three balanced phases each carry 4 A of third harmonic current. Those components are in phase. What is their contribution to neutral current?","They add to 12 A on the same RMS basis. A third of a cycle at the fundamental is a whole cycle at the third harmonic. The usual cancellation of the balanced fundamental does not apply.","What measurement would distinguish this from an ordinary load imbalance?","Compare the neutral spectrum with all three phase spectra. A large third harmonic and a small fundamental point to a different cause than a large fundamental imbalance."],
 "building":["37.3","A study assumed a transformer of 2,000 kVA with an impedance of 5.75% at 480 V. The transformer on site has 4.5%. The main switchboard behind it is rated for 50 kA. What do you do?","The full current is 2,406 A. With 5.75%, the fault current at the switchboard is 41.8 kA. With 4.5% it is 53.5 kA, and that is above the rating. I stop the work before the switchboard gets power. Then the study has to be done again with the impedance on the nameplate. Every board behind the transformer needs a new check, because the settings and the labels came from the old value.","The new study is approved, and the settings are in its table. The breaker of a feeder still opens every time a motor starts. What do you look at first?","I compare the settings in the breaker with the table. A trip unit can arrive with an instantaneous part that begins at 1.5 times its rating. For a breaker of 250 A that is 375 A, and a motor start of 700 A opens it at once. Then the breaker is fine, and nobody has entered the settings from the study."],
 "sub":["27.9","A new substation connects four transmission lines. The owner wants to take any one circuit breaker out for maintenance and keep all four lines in service. Would you choose a single bus or a ring bus?","A ring bus. On a single bus, each line has one breaker, so the line is out of service together with its breaker. In a ring, the four breakers form a closed loop, and each line connects between two of them. With one breaker out, the line still has the other one. Both layouts need four breakers for the four lines.","One breaker of the ring is out for maintenance. A fault on a line then opens the breakers beside that line. Which lines stay connected?","That depends on the line. Number the lines 1 to 4 around the ring and take out the breaker between lines 1 and 2. A fault on line 1 leaves lines 2, 3 and 4 connected. A fault on line 3 opens the breakers on both sides of it. Line 2 then has no closed breaker left, although nothing is wrong with it. Only lines 4 and 1 stay connected. So plan the maintenance for a time when the grid can do without a second line."],
 "line":["27.16","A long transmission line crosses flat ground. Its poles stand 500 ft apart and hold the wire 55 ft above the ground. In the middle of each span, the wire hangs lower by an amount called sag. At the highest temperature that the wire may reach, the sag is 10 ft. The wire must stay at least 23 ft above the ground. A landowner asks you to leave out one pole. What would you check?","Without that pole, one span is 1,000 ft long. For a first estimate, assume that the tension of the hot wire stays the same. Sag then grows with the square of the span: 4 × 10 = 40 ft. The wire would hang 55 − 40 = 15 ft above the ground, 8 ft too low. This fits a long row of spans, where one longer span changes the tension only a little. The calculator in the lesson shows less sag, because it treats one span as a whole line. Calculate with the real spans before you decide.","Could more tension in the wire solve the problem?","Yes, if the wire and the poles that anchor its ends can take it. The sag may be at most 55 − 23 = 32 ft. With the same wire and span, sag times tension stays the same, so the hot wire needs 40 / 32 = 1.25 times the tension. Cold weather tightens it further, and the highest tension must stay below a set share of its breaking strength. The two poles beside the long span also hold 1.5 times as much wire, and wind swings that span farther to the side. Taller poles there are another option."],
 "scada":["27.24","A remote display shows a closed breaker after the local event log shows it opened. Which time would you check first?","Find the source timestamp of the last valid position sample. A fresh display refresh can repeat an old sample. Check its quality flag and both clocks before ordering the events.","Both clocks agree and the sample is fresh. What would you compare next?","Trace the point identifier and open or closed encoding from the simulated source through the gateway to the display. Compare both states to catch an inverted mapping."],
 "orbit":["15.7","A spacecraft draws 60 W throughout an eclipse lasting 30 minutes. A payload draws another 40 W for 15 minutes. The converter is 80% efficient. How much energy reaches the loads and how much leaves the battery?","The base load uses 30 Wh and the payload adds 10 Wh. The loads need 40 Wh. At 80% conversion efficiency the battery must deliver 50 Wh.","What if 20% of the starting battery energy must remain unused?","Only 80% is available. Divide 50 Wh by 0.8 to get 62.5 Wh at the start. The battery must also support the peak power when the payload runs."],
 "charger":["13.11","A charger takes 5 kW and delivers 4.75 kW at steady state. How much heat must the cooling model account for?","The difference is 250 W if both measurements cover the same converter and heat is the only other output. Its efficiency is 95%. Check whether fans and pumps sit inside that measurement boundary.","Can a single case temperature tell you which component triggered derating?","Several parts share the cooling path. Compare temperatures at the limiting sensors with current and loss estimates as the charger reduces power."],
 "vrm":["30.3","A processor rail can lose 30 mV in total as the load rises by 15 A. What impedance target does that suggest?","Divide the allowed change by the current step. The target is 2 mΩ. If 10 mV of the budget already goes to a static error, only 20 mV remains, or about 1.33 mΩ.","Why could a rail pass a DC resistance check and still dip too far?","The load edge excites the power network over a range of frequencies. Look for impedance peaks and compare the rail at the processor with the regulator output."],
 "usb":["25.3","A charger accepts a request for 15 V. A log shows that the load rises before the source signals readiness. Why is that a problem?","Acceptance begins a transition. The old voltage may still be present. Align the request, acceptance and PS_RDY message with the measured bus voltage and input current.","Which samples belong in a steady state efficiency comparison?","Use a settled interval after readiness and voltage verification. Average input and output power over that same interval. Report the transition separately."],
 "inverter":["27.0","A plant has a circular apparent power limit of 50 MVA. At 40 MW, what is the largest magnitude of reactive power it can supply?","Under the stated circular limit, the remaining reactive magnitude is the square root of 50 squared minus 40 squared, or 30 MVAr. Either sign gives the same apparent power.","Does a point inside that circle explain the response during a voltage dip?","The circle contains no time information. Compare voltage, current and power traces against the model, including when current limiting starts and how the controller recovers."],
 "backup":["15.7","A simulated backup pack has four identical cells rated at 3 V and 2 Ah in series. A test load draws 6 W. What ideal runtime should you predict?","The series string supplies 12 V nominally and still has 2 Ah. Its nominal energy is 24 Wh. At constant voltage with all energy available and no conversion loss, that gives four hours.","The converter delivers 90% of the energy and the pack releases only 75% of nominal energy before cutoff. What changes?","The load receives 16.2 Wh, enough for 2.7 hours at 6 W. Compare the actual energy delivered and cutoff time with this model in the simulated test."],
 "traction":["13.11","An inverter loss map gives 600 W for ten seconds and 100 W for the next fifty seconds. What average loss should a repeated cycle produce?","The high load adds 6,000 J and the lower load adds 5,000 J. Divide 11,000 J by 60 seconds to get about 183.3 W.","Would steady operation at 183.3 W prove the peak junction temperature is acceptable?","The burst of ten seconds can create a higher peak. Compare the temperature trace during repeated bursts with the steady test under the same cooling conditions."],
 "railway":["15.7","A train can return 30 kWh during braking. Its battery holds 100 kWh and starts at 85% of that energy. How much can it store?","The empty space is 15 kWh. Even with perfect conversion, at most half the returned energy fits. The rest needs another destination in this model.","What if braking lasts six minutes and the battery can absorb only 100 kW?","Over a tenth of an hour the power limit permits at most 10 kWh. The actual amount also depends on how braking power varies during those minutes."],
 "vfd":["27.39","A fan runs at 80% of its original speed. Under the fan affinity laws, what fraction of the original shaft power is required?","For the same fan under similar flow conditions, power varies with the cube of speed. Cubing 0.8 gives 0.512, or 51.2% of the original power.","Would the electrical input necessarily fall to 51.2% too?","Motor and drive efficiency can change with speed and load. Compare measured input power at both points and confirm that the fan still supplies the required flow."],
 "servo":["27.37","A motor winding has 2 Ω of resistance. A 12 V command reaches a stationary brushed motor. Why can its current be higher than during motion?","At rest there is no opposing voltage from rotation. If the shaft stays still, current tends toward 6 A after the inductive transient, assuming a constant supply and no current limit.","What if rotation generates 8 V against the supply?","That leaves 4 V across the resistance at steady speed. The resulting 2 A produces one ninth of the winding heat per second compared with 6 A at the same resistance."],
 "motion":["3.13","A robot control loop crosses unity gain at 100 Hz with 50° of phase margin. A sensor adds exactly 1 ms of delay. What margin remains?","One cycle takes 10 ms. The delay consumes a tenth of a cycle, or 36°. A pure delay leaves the magnitude unchanged. At that crossover the margin drops to 14°.","What if the sensor also filters the signal?","Measure the new loop magnitude and phase. The filter can move the crossover, so read the margin at the new unity gain frequency."],
 "powercontrol":["3.13","A regulator samples every 20 µs. Conversion takes 4 µs. Calculation then takes another 9 µs. The next duty update latches 12 µs after sampling. Does it make that update?","The two operations run in sequence and finish after 13 µs. The result misses the latch by 1 µs even though it finishes within one sample period.","If the latch opens only once per period, when can the result first take effect?","The next opportunity is 32 µs after sampling. Model that extra period of delay and check the effect on stability."],
 "shipauto":["27.24","A ship simulator reports a source transfer while the dashboard still shows the old source. How would you tell a stale value from a swapped label?","Record the source identifier, timestamp and quality at the simulator and at the dashboard. A source timestamp that stops advancing suggests stale data. A fresh value under the wrong name suggests a mapping error.","How would you test the mapping if the two sources usually have the same value?","In the simulator, change one point at a time while holding the other fixed. Record which indicator follows each change, then repeat in the opposite direction."],
 "fpga":["32.8","A streaming interface runs at 200 MHz. Its longest path needs 4.6 ns from the launch edge until data settles. Setup takes 0.3 ns. Is there room for 0.2 ns of uncertainty?","The period is 5 ns. With coincident clock edges the data and setup leave 0.1 ns. Allowing another 0.2 ns gives a 0.1 ns shortfall.","Would a passing setup report after slowing the clock settle the timing review?","Check the minimum path separately. A hold violation concerns the same edge and can persist at the slower clock rate."],
 "vehicle":["20.6","An ideal CAN bus model has a 120 Ω termination at each end. A simulated resistance check across the pair reads 120 Ω. What might be missing?","Both resistors should appear in parallel and give 60 Ω. One disconnected termination would leave 120 Ω. A break that isolates one end could produce the same reading.","Would a reading of 60 Ω prove the resistors are at the ends?","Two adjacent resistors give the same DC value. Check their locations on the harness drawing and compare edge reflections at both ends."],
 "cell":["15.1","A cell supplies 2 A for 30 minutes and then 1 A for another 30 minutes. How much charge left the cell?","The first interval removes 1 Ah and the second removes 0.5 Ah. The total is 1.5 Ah. That is a charge measurement.","Can you get delivered energy from that number alone?","You also need voltage. At constant interval voltages of 3.6 V and 3.4 V, the intervals deliver 3.6 Wh and 1.7 Wh. That gives 5.3 Wh in total."],
 "hybrid":["15.7","A vessel arrives at berth with 120 kWh stored. It must leave with 40 kWh. How long can a 16 kW load for lighting and other onboard services run through a converter with 90% efficiency?","The vessel can draw 80 kWh from storage. The converter delivers 72 kWh to the onboard services. At 16 kW that gives 4.5 hours.","A 4 kW pump runs for the first hour on the same converter. How much time is left after that hour?","The first hour uses 20 kWh at the loads. The remaining 52 kWh supports the original 16 kW for 3.25 more hours."],
 "antenna":["21.11","Two antennas each accept 90% of the incident power. One radiates 80% of what it accepts and the other radiates 50%. Do they perform equally?","For 1 W of incident power, the first radiates 0.72 W and the second radiates 0.45 W. An identical input match can hide a large difference in loss.","Would the first antenna always deliver a stronger signal to a receiver in one direction?","Compare the radiation patterns and polarization in the installed orientation. Total radiated power alone does not specify the power sent in that direction."]
};
// The original path questions live with their career descriptions.
const careerReading={"t0":"24.12","test":"31.18","sys":"23.3","fae":"24.10","server":"23.3","air":"31.9","chip":"32.24","bring":"24.10","perf":"30.3","memory":"30.1","io":"30.2","mixed":"3.3","pmic":"24.12","t1":"27.24","t2":"27.22","field":"27.9","power":"13.2","plane":"29.12","prop":"13.15","automation":"25.12","firm":"32.22","ev":"23.7","store":"15.6","bms":"15.6","rf":"21.7"};
const careerFollow={
 "test":["Both fixtures now pass a reference unit. Is the disagreement resolved?","Try devices near each limit in mixed order on both fixtures. A reference far from either limit can pass despite a bias large enough to change marginal results."],
 "sys":["How would you test whether reset releases before the last rail settles?","Capture the rail at the receiving device alongside reset and its clock. Compare the interval with the required startup time on both passing and failing runs."],
 "fae":["The customer board works with the evaluation board’s supply. What would you measure next?","Compare the converter input at its pins during the same load step on both supplies. Include the cables and connectors in the comparison."],
 "server":["The standby rail stays up. Which two events would you align with the firmware log?","Capture the card supply becoming valid and reset releasing. Use one common marker to locate the first access relative to both events."],
 "air":["Why might multiplying two channel failure probabilities understate the risk?","That product assumes independence. One shared supply or connector can interrupt both channels in the same event."],
 "chip":["Which behavior would you check during a stall on a ready and valid interface?","For a protocol that requires data to be held until acceptance, check that valid and the offered data stay stable. Count a transfer only on a clock edge with both ready and valid asserted."],
 "bring":["How could the package swap itself hide the original fault?","Reassembly can change contact pressure or temperature. Repeat the original pairing under the same conditions and verify that the symptom returns."],
 "perf":["Two tasks average the same power. Why might only one cause a supply dip?","A short burst can demand current faster than the regulator responds. Align the local rail minimum with the start of the burst and compare the two current traces."],
 "memory":["What would a lane swap tell you in a test fixture that supports remapping?","Keep the pattern and rate fixed. A failure that follows a physical route points toward that route. A fault that follows the logical lane calls for a different test."],
 "io":["Why keep the bit pattern fixed while sweeping the rate?","Different patterns can change how often bits switch and how earlier symbols affect later ones. Holding the pattern fixed makes the rate comparison easier to interpret."],
 "mixed":["An RC filter has 20 pF at its output. A probe adds 10 pF in parallel. What happens to the corner?","With resistance unchanged, the corner falls to 20 divided by 30, or two thirds of its former frequency."],
 "pmic":["What would you suspect if a narrow spike shrinks when you shorten the probe return?","The probe loop may be picking up switching noise. Compare the same node at the same bandwidth with both connections before assigning the spike to the rail."],
 "field":["How would you show a shared failure point on a supply drawing?","Trace each rack back to its source. Mark every device common to both routes and check whether an independent alternative actually reaches each rack."],
 "power":["Which part of the droop would you expect extra ideal capacitance to reduce?","For the same current deficit it reduces the rate of voltage fall. The initial voltage step also depends on resistance, inductance and the measurement connection."],
 "plane":["Which observation could invalidate an otherwise adequate stored energy estimate?","The voltage at the converter input can cross its shutdown threshold before the stored energy is exhausted. Compare that minimum with the threshold throughout the transfer."],
 "prop":["A drive draws 70 A while the source supplies 50 A for 2 ms. How much charge must the bus capacitor supply if it is the only other source?","The difference is 20 A. Over 2 ms that removes 40 mC from the capacitor."],
 "automation":["A simulated level transmitter sends 12 mA on a linear 4 to 20 mA range. Where should the display sit?","Subtract the 4 mA offset and divide by the 16 mA span. The result is halfway between the configured endpoints."],
 "firm":["How could you test the delay introduced by logging without printing anything?","Replace the print with a controlled delay and sweep its duration. Compare the first peripheral access with the ready signal to check whether timing explains the change."],
 "ev":["Sleep current is unchanged. How could the new software still drain the battery faster?","Count wake events and measure the charge used on each wake. Longer or more frequent wake periods can raise average current while sleep current stays fixed."],
 "store":["Which two power readings would help separate a battery limit from a conversion loss?","Compare simultaneous battery output and inverter output at known measurement boundaries. Also check the active power limit and any auxiliary loads between the meters."],
 "bms":["What would you learn from the voltage just after the current pulse ends?","A quick rebound suggests a voltage drop related to current. Compare the cell and sense wiring under the same pulse before interpreting the result as lost capacity."],
 "rf":["An extra passive loss of 3 dB sits ahead of the receiver at the reference temperature. What happens to sensitivity at the fixture input?","With a matched path and the same required signal quality, the fixture input now needs 3 dB more signal. Check the loss at the test frequency before changing the receiver."]
};
function projectView(ask){
 const r=roleFor(state.chosen),track=tracks[["t0","t1","t2"].indexOf(r.id)];
 const scenario=careerCases[r.id], reading=scenario?scenario[0]:careerReading[r.id];
 const prompt=scenario?examText(scenario[1]):r.question;
 const answer=scenario?examText(scenario[2]):r.explain;
 const pair=scenario?scenario.slice(3):careerFollow[r.id];
 const follow=track?more("Follow-up",track[9]):'<details><summary>Follow-up</summary><p>'+examText(pair[0])+'</p>'+more("Check your answer",examText(pair[1]))+'</details>';
 return '<div class="etrail">'+(ask?btn("interviews","Interviews"):btn("projects","Projects"))+ico("next")+'<b>'+(ask?"Career path: "+r.name:projectName(r))+'</b></div>'+title(ask?"Career path question":"Project: "+projectName(r))+go(routeTo(r.id),"Career path: "+r.name)+
 '<article class="estack eshort"><div class="erule"><div class="mini">'+(ask?"Interview case":"Deliverable")+'</div><h3>'+(ask?prompt:projectName(r))+'</h3>'+(ask&&scenario?'':'<p>'+(ask?r.summary:r.task)+'</p>')+'</div>'+
 (ask?more("Compare your reasoning",answer)+follow+'<div class="career-reading"><div class="mini">Review the lesson</div>'+chapter(reading)+'</div>':
 (track?'<h3>Assignment</h3><p>'+track[11]+'</p>'+more("Check the calculation",track[13]):'<p>'+r.summary+'</p>'+more("Review checklist","State the assumptions, units and operating limits. Annotate the relevant evidence. Explain the decision and the next test.")))+'</article>'+
 (ask?interviewBank26(r):"")+moduleLink(r.unit,"study-"+r.id)+pathPicker(r.id)+foot(ask?back("interviews","All interviews"):back("projects","All projects"),go((ask?"task-":"question-")+r.id,ask?"Open project":"Interview question"));
}
function practicePage(){
 return title("Practice")+'<p>Pick a lab. Your settings and completed checks stay with its lesson.</p><div class="erow">'+go("scope","Oscilloscope lab")+go("tuned","Tuned MOSFET lab")+'</div><div class="practice-list">'+["rc","chip","aircraft","marine","thermal","grid","sag","event","droop","orbit","timing","timer","limit","energy","dc","ac"].map(k=>moduleLink(k,"repeat-"+k)).join("")+'</div>';
}
const rcGuide={5:"A 10 kΩ load is connected across the capacitor. Compared with the unloaded circuit, which way does the cutoff move?",6:["Lower","Higher"],7:1,12:"Both changes reduce the output. Which test distinguishes them?",13:["Measure the low-frequency gain","Check only whether the peak fell"],14:0,15:"The load divides the DC voltage and lowers the resistance seen by C, raising the corner. Doubling C leaves DC gain at 1 and halves the corner. Cutoff is relative to each passband."};
const getUnit=k=>k==="rc"?rcGuide:units[k];
const starter=k=>({p:-1,a:-1,x:units[k]?.[9]?.[4]??0,y:units[k]?.[10]?.[4]??0,trial:0,seen:1});
function record(k){return state.progress[k]||(state.progress[k]=starter(k))}
function lessonNav(k){
 const r=state.from?roleFor(state.from):null;
 if(r)return '<div class="etrail">'+btn("paths","Career paths")+ico("next")+btn(routeTo(r.id),r.name)+ico("next")+'<b>Lesson</b></div>';
 if(state.returnPractice)return '<div class="etrail">'+btn("practice","Practice")+ico("next")+'<b>'+unitName(k)+'</b></div>';
 const i=k==="rc"?1:units[k][16];
 return trail("field-"+i,fields[i][0],k==="rc"?"First-order circuits":"Lesson");
}
function endUnit(k){
 const r=roleFor(state.from);
 if(r)return foot(back(routeTo(r.id),"Back to career path"),go("task-"+r.id,"Continue to project"));
 if(state.returnPractice)return foot(back("practice","All practice"),go("learn","Learn"));
 if(k==="rc")return foot(go("topic-rc","Quick reference"),go("tab-3","Next · Practice"));
 if(k==="dc")return '<a class="ordered" href="#module-33/lesson-0">New to circuits? Seven questions show where to start '+ico("link")+'</a>'+foot(go("topic-ohm","Ohm’s law"),go("topic-div","Next · Voltage dividers"));
 if(k==="ac")return foot(go("topic-power","Three-phase power"),go("field-12","Power systems"));
 return foot(go("field-"+units[k][16],"All lessons of this topic"),go("practice","More practice"));
}
function choices(code,options,value){
 return '<div class="responses">'+options.map((v,i)=>btn(code+"-"+i,'<span>'+"AB"[i]+'</span>'+v,"reply",'aria-pressed="'+(value===i)+'"')).join("")+'</div>';
}
function prediction(k){
 const u=getUnit(k),d=record(k);
 return '<div class="predict"><div class="mini">01 · Predict</div><h3>'+u[5]+'</h3>'+choices("predict",u[6],d.p)+(d.p<0?'<p class="hinted">Choose a prediction to begin. You can revise it as you explore.</p>':'<p class="hinted">Prediction recorded. Test it below.</p>')+'</div>';
}
function finishLab(k,ok){
 const u=getUnit(k),d=record(k);
 if(!ok)return '<div class="lab-note" role="status">'+(k==="rc"?"Try both changes to unlock the explanation.":"Adjust the controls to reach the target. Then explain your result.")+'</div>';
 const review='<div class="explain-note"><b>'+(d.p===u[7]?"Your prediction holds.":"Revisit your prediction.")+'</b> '+u[6][u[7]].replace(/[.]$/,"")+'. '+((k==="rc"?"The parallel load reduces the resistance seen by C, so the cutoff rises.":k==="chip"?"In this sweep a higher voltage can move the run into the passing region.":u[4]))+'</div>';
 const correct=d.a===u[14],feedback=d.a<0?"":correct?u[15]:"Try again. "+(k==="rc"?"At very low frequency, the capacitor draws almost no current.":k==="sag"?"Think of the length of the wire. A cold wire is shorter.":u[3]);
 return '<section class="defend"><div class="mini">03 · Explain</div>'+review+'<h3>'+u[12]+'</h3>'+choices("reason",u[13],d.a)+
 (feedback?'<div class="lab-note '+(correct?'success':'')+'" role="status"><strong>'+(correct?'Lab complete. ':'')+'</strong>'+feedback+'</div>':"")+
 (correct?'<div class="erow eapart">'+go("restart","Repeat lab")+go("finish","Return to lesson")+'</div>':"")+'</section>';
}
const shownNum=n=>Number(n.toFixed(3));
// 28 V, but 90%.
function withUnit(v,u){return v+(/^[%°×]$/.test(u)?"":" ")+u}
function inputRange(code,s,v){
 return '<label><span>'+s[0]+'<output data-read="'+code+'">'+withUnit(v,s[5])+'</output></span><input type="range" aria-label="'+s[0]+'" data-knob="'+code+'" value="'+v+'" min="'+s[1]+'" max="'+s[2]+'" step="'+s[3]+'" style="--pos:'+((v-s[1])/(s[2]-s[1])*100)+'%"></label>';
}
function shmoo(d){
 const fs=[1.6,1.8,2,2.2,2.4,2.6,2.8];
 let rows='<div class="shmoo" role="img" aria-label="Synthetic test sweep. P means pass and F means fail. Rows are in millivolts, columns in gigahertz. Lowest passing voltage at '+d.x+' GHz is '+chipMin(d.x)+' millivolts."><span>mV</span>'+fs.map(f=>'<b class="'+(f===d.x?'current':'')+'">'+f.toFixed(1)+'</b>').join("");
 for(let v=1000;v>=700;v-=25)rows+='<b class="'+(v===d.y?'current':'')+'">'+v+'</b>'+fs.map(f=>'<div class="'+(v>=chipMin(f)?'passed':'failed')+(v===d.y&&d.x===f?' picked':'')+'">'+(v>=chipMin(f)?'P':'F')+'</div>').join("");
 return '<div class="legend3">Clock (GHz) · P passes · F fails</div>'+rows+'</div>';
}
function traceCase(k){return ["aircraft","marine","droop"].includes(k)}
function drawBus(){
 const svg=q(".bus-plot"),k=state.unit;
 if(!svg||!traceCase(k))return;
 const w=svg.clientWidth,h=svg.clientHeight;
 if(!w||!h)return;
 const d=record(k),u=units[k],air=k==="aircraft",m=k==="marine";
 const start=air?28:m?750:1000,end=air?12:m?640:820,scale=air?5:m?8:1.2,unit=m||air?"V":"mV",xUnit=m||air?"ms":"µs";
 const left=42,right=w-13,top=12,bottom=h-33,x=t=>left+t*(right-left)/scale,y=v=>top+(start-v)/(start-end)*(bottom-top);
 const first=starter(k);
 const sample=s=>[air?s.x:m?s.y:1.2,start-u[11](s.x,s.y)[0],start-(air||m?0:2*s.x)];
 const [t,v,atZero]=sample(d),[t0,v0,initial]=sample(first),limit=start-u[11](d.x,d.y)[1];
 let g="";
 for(const tick of [0,0.25,0.5,0.75,1]){
 const level=start-tick*(start-end);
 g+=line("M"+left+" "+y(level)+"H"+right,"var(--grid)",1);
 if(tick===0||tick===.5||tick===1)g+=label(left-6,y(level)+4,shownNum(level),"var(--sub)",11,"end","var(--mono)");
 }
 for(const tick of [0,.5,1]){
 const t=tick*scale;
 g+=line("M"+x(t)+" "+top+"V"+bottom,"var(--grid)",1)+label(x(t),bottom+17,shownNum(t),"var(--sub)",11.5,"middle","var(--mono)");
 }
 g+=line("M"+left+" "+y(limit)+"H"+right,"var(--trigger)",1.6,'stroke-dasharray="3 4"');
 const trace=(t,v,a,c,ref)=>line("M"+left+" "+top+"V"+y(a)+"L"+x(t)+" "+y(v),c,ref?2:2.4,ref?'stroke-dasharray="6 4"':"")+dot(x(t),y(v),ref?4.6:3.1,c,ref?"var(--scope)":c);
 g+=trace(t0,v0,initial,"var(--reference)",true)+trace(t,v,atZero,"var(--a)",false);
 svg.setAttribute("viewBox","0 0 "+w+" "+h);
 svg.setAttribute("aria-label","Voltage from "+start+" "+unit+" to "+shownNum(v)+" "+unit+" at "+t+" "+xUnit+". The initial case ends at "+shownNum(v0)+" "+unit+" at "+t0+" "+xUnit+". Limit "+limit+" "+unit+".");
 svg.innerHTML=g;
}
function busView(k){
 const u=k==="droop"?"mV":"V",l=k==="droop"?950:k==="aircraft"?22:720;
 return '<div class="bus-head"><span>Voltage ('+u+')</span><span>Time ('+(k==="droop"?"µs":"ms")+')</span></div><svg role="img" class="bus-plot"></svg><div class="bus-key"><span>Initial</span><span>Selected</span><span>'+l+' '+u+' limit</span></div>';
}
function timerPlot10(d,values){
 const [v,,,,,,caption]=values;
 const waves=(ticks,base)=>{let plot="M0 "+base,y=base;for(let i=ticks;i<4000;i+=ticks){y=y===base?base-25:base;plot+="H"+i/4000*320+"V"+y}return plot+"H320"};
 return '<div class="pin10"><span>Pin 2 · logic level</span><span>0.5 ms/div</span></div><svg class="pinWave10" role="img" aria-label="Logic level for four milliseconds. Initial rate 500 Hz. Current rate '+shownNum(v)+' Hz." viewBox="0 0 320 107"><path d="M0 0V107M40 0V107M80 0V107M120 0V107M160 0V107M200 0V107M240 0V107M280 0V107M320 0V107M0 13H320M0 38H320M0 68H320M0 93H320" stroke="#294769" stroke-width="1.25"/><path d="'+waves(1000,38)+'" fill="none" stroke="#75d9ff" stroke-dasharray="5 3" stroke-width="2.4"/><path d="'+waves(d.x*(d.y+1),93)+'" fill="none" stroke="#ffda39" stroke-width="2.7"/></svg><div class="pin10"><span>Top · 500 Hz reference</span><b>Bottom · '+shownNum(v)+' Hz</b></div><div class="read-result" aria-live="polite"><span>'+caption+'</span></div>'+timerCode10(d.x,d.y);
}
function timerCode10(div,top){
 return '<div class="code10"><small>Illustrative C · mock registers</small><code>PORT.FUNC[2] = TIMER0_OUT;<br>T0.CTRL = 0u;<br>T0.DIV = <b>'+div+'u</b>;<br>T0.TOP = <b>'+top+'u</b>;<br>T0.CNT = 0u;<br>T0.CTRL = EN | TOGGLE;</code></div>';
}
function embedded10(){
 return '<details class="ref10"><summary>Read the C beside the hardware</summary><p>In this model the port and timer clocks are on, the pin starts low and the timer is stopped. PORT.FUNC routes the timer to pin 2. T0 names a group of volatile hardware registers. The suffix u marks an unsigned constant. The | operator combines enable and toggle bit masks.</p><p>On a real board, check the clock tree, pin mux, divider encoding and flag clearing rules in the reference manual. Measure two rising edges on the same pin to find the period.</p><a class="pub5" href="https://beej.us/guide/bgc/html/split/" target="_blank" rel="noopener noreferrer">C syntax reference · Beej’s Guide '+ico("link")+'</a></details>';
}
// The wire of the sag lab. Up to 1,000 ft of span and 55 ft of height fit at every setting, so a longer or looser wire always looks it.
function sagWire(span,sag,span0,sag0){
 const {svg,text,line,ground,hang,circle,INK}=GridArt,X=ft=>46+.28*ft,Y=ft=>140-2*ft,mid=X(span/2),color=sag>32?INK.hot:INK.wire,long=span.toLocaleString("en-US");
 const pole=ft=>line(X(ft),140,X(ft),Y(55)-6,{color:INK.steel,width:5});
 return svg(340,178,"Two poles "+long+" ft apart hold a wire 55 ft above the ground. In the middle it hangs "+(55-sag).toFixed(1)+" ft above the ground. The lowest height allowed is 23 ft.",
 ground(8,332,140,8),line(40,Y(23),332,Y(23),{color:INK.warn,width:2.2,dash:"1 5",mark:"limit"}),pole(0),pole(span),
 hang(X(0),Y(55),X(span0),Y(55),2*sag0,{color:INK.violet,width:2,dash:"6 5",mark:"start"}),circle(X(span0),Y(55),3,{fill:INK.violet}),hang(X(0),Y(55),X(span),Y(55),2*sag,{color,width:2.6,mark:"wire"}),
 line(mid,Y(55),mid,Y(55-sag),{color,width:1.4,arrow:sag<9?"end":"both"}),text(mid,18,"sag "+sag.toFixed(1)+" ft",{color}),
 text(36,Y(55)+5,"55 ft",{anchor:"end",color:INK.soft}),text(36,Y(23)+5,"23 ft",{anchor:"end",color:INK.warn}),text(mid,168,"span "+long+" ft",{color:INK.soft}));
}
function sagView(span,sag,span0,sag0){
 const {INK}=GridArt;
 return '<div class="sag-view">'+sagWire(span,sag,span0,sag0)+'<div class="bus-key" style="--reference:'+INK.violet+';--a:'+(sag>32?INK.hot:INK.wire)+';--trigger:'+INK.warn+'"><span>Starting wire</span><span>Your wire</span><span>Lowest height allowed</span></div><p class="hinted">Heights are drawn about seven times larger than lengths.</p></div>';
}
function outputVisual(k,d,values){
 if(k==="timer")return timerPlot10(d,values);
 const [value,limit,max,unit,name,ok,caption]=values;
 const minimum=k==="limit"?930:k==="event"?-20:0;
 const pct=v=>Math.max(0,Math.min(100,100*(v-minimum)/(max-minimum)));
 const base=units[k][11](starter(k).x,starter(k).y)[0];
 const rail=(text,v,color)=>'<div class="bar-title">'+text+'<b>'+withUnit(shownNum(v),unit)+'</b></div><div class="lab-bar"><i style="width:'+pct(v)+'%;background:'+color+'"></i><b style="left:'+pct(limit)+'%"></b></div>';
 const graph=k==="chip"?shmoo(d):k==="sag"?sagView(d.x,value,starter(k).x,base):traceCase(k)?busView(k):'<div class="barbox">'+rail(k==="grid"?"Before outage":"Initial setting",k==="grid"?value/2:base,"var(--sub)")+rail(name,value,"var(--a)")+'<div class="bar-legend"><span>'+withUnit(minimum,unit)+'</span><b>Marker · '+withUnit(shownNum(limit),unit)+'</b><span>'+withUnit(max,unit)+'</span></div></div>';
 return graph+'<div class="read-result" aria-live="polite"><b>'+name+' · '+withUnit(shownNum(value),unit)+'</b><span>'+caption+'</span></div>';
}
function refreshExperiment(k){
 const d=record(k),u=units[k],values=u[11](d.x,d.y);
 if(!q(".lab-graph"))return;
 q(".lab-graph").innerHTML=outputVisual(k,d,values);drawBus();
 q(".end-check").innerHTML=finishLab(k,values[5]);
 main.querySelectorAll("[data-knob]").forEach(input=>{
 const prop=input.dataset.knob,s=u[prop==="x"?9:10];
 input.style.setProperty("--pos",((d[prop]-s[1])/(s[2]-s[1])*100)+"%");
 const val=withUnit(d[prop],s[5]);q('[data-read="'+prop+'"]').textContent=val;
 input.setAttribute("aria-valuetext",val);
 });
}
function experiment(k){
 const u=units[k],d=record(k);
 const boxes=d.p<0?"":'<div class="experiment"><div class="test-heading"><div class="mini">02 · Test</div>'+btn("resetcase",ico("reset")+"Reset settings","ecorner")+'</div><p><strong>'+u[8]+'</strong></p><div class="bench"><div class="lab-graph"></div><div class="eknobs knobs3">'+inputRange("x",u[9],d.x)+(u[10]?inputRange("y",u[10],d.y):"")+'<p class="hinted">'+(k==="timer"?"The horizontal scale stays fixed. Compare rising edges against the dashed reference.":state.unitTab===2?u[3]:traceCase(k)?"Each trace stops at the end of its discharge interval. The dashed trace uses the initial settings.":k==="chip"?"The highlighted cell follows your selections.":k==="sag"?"Both scales stay fixed. The dashed wire uses the initial settings.":"The vertical marker shows the comparison value.")+'</p><p class="hinted">'+(k==="chip"||k==="event"?"Synthetic data":"Calculated example")+'</p></div></div></div><div class="end-check"></div>';
 return '<section class="inline-lab"><header>'+ico("labs")+'<h2>'+u[1]+'</h2></header>'+prediction(k)+boxes+'</section>';
}
function sampleUnit(){
 const k=state.unit,u=units[k];
 const mode=state.unitTab;
 return lessonNav(k)+title(u[0])+modes("studyview-",["Concept","Worked example","Guided lab"+(state.done.includes(k)?" ✓":"")],mode)+
 (mode===0?'<div class="estack"><p>'+u[2]+'</p><div class="erule"><div class="mini">Model</div><p>'+u[3]+'</p></div>'+go("studyview-1","See a worked example")+'</div>':mode===1?'<div class="estack"><h3>Worked example</h3><p>'+u[4]+'</p><p>'+u[3]+'</p></div>':"")+
 (mode===2?'<p>'+u[2]+'</p>':"")+
 (mode===0&&state.done.includes(k)?'<div class="completed">'+ico("labs")+'Lab complete '+go("studyview-2","Review results")+'</div>':experiment(k))+(k==="timer"?embedded10():"")+endUnit(k);
}
function rcExperiment(){
 const k="rc",d=record(k);
 const rx=state.r*1e3,cap=state.c*1e-9,corner=1/(2*Math.PI*rx*cap);
 const trial=d.trial;
 const variants=["Unloaded","Double C","Add 10 kΩ"];
 const relative=10/(10+state.r);
 const predict=prediction(k);
 return '<section class="inline-lab rc-in"><header>'+ico("labs")+'<h2>Why did the output shrink?</h2></header><p class="rc-intro">Start with your lesson values, '+state.r+' kΩ and '+state.c+' nF at '+freq(state.f)+'. The lab uses a 1 V peak sine.</p>'+predict+
 (d.p<0?"":'<div class="experiment"><div class="mini">02 · Compare</div><p>Try both changes separately. Watch the corner frequency and the low-frequency gain.</p>'+modes("trial-",variants,trial,"trials")+lab()+
 '<div class="lab-stats">'+variants.map((v,i)=>'<div class="'+(trial===i?'here':'')+'"><b>'+v+'</b><span>'+((d.seen&(1<<i))?freq(i===0?corner:i===1?corner/2:corner/relative)+" · "+(i===2?relative.toFixed(3):"1.000")+" V/V":"Try this case")+'</span></div>').join("")+'</div><p class="hinted">Each entry shows cutoff and low-frequency gain. The cutoff is measured relative to that case’s own passband.</p></div>'+finishLab(k,d.seen===7))+'</section>';
}


function reference(){
 const k=state.topic,d=book[k];
 if(!d)return crumb("Reference","Handbook")+title("Quick reference")+handbookLinks()+handbookGuide()+(state.marked.length?'<div class="esaved saved4"><div class="mini">Bookmarks</div>'+state.marked.map(t=>btn("topic-"+t,ico("save")+book[t][0])).join("")+"</div>":"")+'<p>Look up an equation, its units and the conditions where it applies. The <a href="components.html">symbol reference</a> shows every circuit symbol.</p><div class="elist eshort">'+Object.keys(book).map(x=>list("topic-"+x,book[x][0],book[x][1]+" · "+book[x][3])).join("")+'</div>';
 const related=k==="ct"||k==="power"?["power","ct"].filter(a=>a!==k):["rc","tau","cap","div","ohm"].filter(a=>a!==k).slice(0,3);
 return '<div class="erow eapart">'+btn('field-'+(related.includes('ct')||related.includes('power')?12:1),d[1]+ico('next'),'elink')+back("ref","All reference pages")+'</div>'+title(d[0],saved(k))+'<article class="estack eshort">'+rule(d[3],d[4],"<p>"+d[5]+"</p>")+'<h3>When it applies</h3><p>'+d[6]+'</p><h3>Worked value</h3><p>'+d[7]+'</p>'+(k==="rc"?'<div class="erow">'+btn("lesson","Study the lesson","eprimary")+go("repeat-rc","Try the guided lab")+'</div>':"")+'</article><h3>Related topics</h3><div class="elist">'+related.map(x=>list("topic-"+x,book[x][0],book[x][3])).join("")+'</div>'+(k==="ct"||k==="power"?go("related-"+(k==="ct"?1:2),"Explore a power systems case"):"");
}
function art(i){
 let g="",a="var(--a)",b="var(--b)",d="var(--line)",m="var(--sub)",paper="var(--pane)";
 if(i===0){
 g='<g transform="translate(142 84) matrix(.94 .41 -.95 .49 0 0)">';
 g+='<rect x="-73" y="-63" width="146" height="138" rx="7" fill="var(--bar)" stroke="'+m+'"/><rect x="-76" y="-69" width="152" height="138" rx="7" fill="var(--tint)" stroke="'+a+'" stroke-width="1.7"/>';
 for(let s=0;s<4;s++){g+='<g transform="rotate('+s*90+')">';for(let j=-2;j<=2;j++){let x=9*j;g+=line("M"+x+" -25v-10l"+(j*4)+" -9v-11",s%2?a:b,1.2)+dot(x+4*j,-55,1.8,paper,a)}g+='</g>'}
 for(let x of [-60,60])for(let y of [-50,50])g+=dot(x,y,4,m,paper);
 g+='<rect x="-27" y="-27" width="54" height="54" fill="'+paper+'" stroke="'+m+'"/><rect x="-31" y="-31" width="54" height="54" rx="4" fill="var(--soft)" stroke="'+a+'"/><rect x="-18" y="-18" width="28" height="28" fill="'+paper+'" stroke="'+a+'"/></g>';
 }else if(i===1){
 g='<rect x="36" y="17" width="208" height="137" rx="10" fill="'+paper+'" stroke="'+m+'" stroke-width="1.6"/><rect x="50" y="32" width="119" height="58" rx="4" fill="var(--scope)" stroke="'+a+'"/>';
 g+=line("M58 59h20l6-15 10 33 11-29 9 22 9-18 8 13 7-7h23",a,2.1);
 for(let k=0;k<5;k++)g+=dot(187,38+11*k,2.2,k<3?a:b)+line("M198 "+(38+11*k)+"h28",m,1.4);
 for(let j=0;j<2;j++)for(let k=0;k<7;k++)g+='<rect x="'+(51+26*k)+'" y="'+(104+j*20)+'" width="19" height="11" rx="2" fill="'+d+'" stroke="'+m+'"/>';
 }else{
 for(let x of [44,236]){
 g+='<g transform="translate('+x+' 0) scale('+(x===44?1:-1)+' 1)">'+line("M-24 154 -9 80 -6 38 0 12 6 38 9 80 24 154 M-9 80 9 80 M-21 140 16 112H-16L21 140M-16 112 9 80M16 112 -9 80M-9 80 7 59 -6 38H6L-7 59 9 80M-6 38 -35 49H35L6 38M-8 65 -40 76H40L8 65",a,1.6)+line("M34 49v9m5 18v9",m,2)+'</g>';
 }
 for(const [x,y,span] of [[78,58,124],[83,85,114]])g+=line("M"+x+" "+y+"q"+(span/2)+" 21 "+span+" 0",b,1.5);
 g+=line("M14 154h254",m,1)+line("M44 12q96 22 192 0",m,1.2);
 }
 return '<svg viewBox="0 0 280 173" aria-hidden="true">'+g+'</svg>';
}
const compareLink=()=>'<div class="compare-link">'+go("compare","See how five grid teams share a project")+'</div>';
const jobNotes=[
 ["Board bring-up, power rails and digital timing","Oscilloscope, logic analyzer and test scripts"],
 ["Fault current, relay logic and breaker operation","Relay settings software and a waveform viewer"],
 ["Phasors, per-unit quantities and AC power flow","A power-flow solver and contingency reports"]
];

function scope(i){
 const [prep,tools]=jobNotes[i];
 return '<div class="scope"><p><b>Start with</b> '+prep+'</p><p><b>Tools</b> '+tools+'</p>'+(i?compareLink():"")+'</div>';
}
// Career path, team, its question, its part of the example project and what it passes on.
const gridTeams=[
 ["dist","Distribution planning","How long can the old substation and its feeders carry the town's load?",["Even with one transformer out of service, the old substation can carry 40 megavolt-amperes (MVA), the unit for transformer ratings. At its peak the town draws 34 MVA, and this load grows 3% a year. After six years it is 34 × 1.03⁶ = 40.6 MVA, above the limit.","Feeders of other substations cannot take over enough load, and the site has no room for another transformer. The planners propose a new substation now, because approval, land and equipment take years. The utility decides whether to pay for it. Large utilities often rank such projects for a yearly budget."],["To transmission planning: the load forecast, the area that needs the substation and the year it has to be ready."]],
 ["t2","Transmission planning","Where should the new substation connect, and what happens when one line is out of service?",["The planners compare several connection points on the transmission grid. For each one they check the voltage, the current in the lines and the current during a fault. Then they repeat the checks with one line or transformer out of service.","The new substation gets only one line, so it has no supply when that line fails. In the United States, planning standard TPL-001 accepts that customers lose power together with the only line that feeds them. Each utility also decides when a substation needs a second line, for example by its load and the length of the line. The planners keep room for one."],["To the three design teams: the connection point, the voltage of the new line, the current that it must carry and the highest fault current. The new equipment must be rated for this fault current."]],
 ["sub","Substation design","Which equipment does the substation need, and how does it fit on the site?",["The team lays out the transformers, the buses and the circuit breakers. A bus is the thick conductor that connects the equipment. The design includes the foundations, the grounding and the station battery, which can still open the breakers when the site has lost its AC power. This work is also called station engineering."],["To the line team: the place and the height at which the new line ends.","To protection and control: the layout, the ratings of the equipment and the one-line diagram, a simple drawing of how the equipment is connected.","To the construction contractor: the drawings of the site."]],
 ["line","Transmission line engineering","Which routes are possible, and how high does the wire have to hang?",["The nearest transmission line is four miles away. The team proposes several routes to it. In Texas, the Public Utility Commission usually decides whether a line is needed and which route it takes. A line of up to five miles to a substation like this one can do without this step if every affected landowner agrees in writing and the utility has bought all the land rights.","The team also chooses the conductor, which is the wire itself, and the poles or towers. A hot conductor gets longer and hangs lower, so the drawings show its height above the ground along the whole route."],["To the construction contractor: the drawings of the line.","To protection and control: the impedance of the line, its opposition to alternating current. Relays are the devices that detect a fault, and some of them use this impedance to estimate how far away it is."]],
 ["t1","Protection and control","Which breakers must open after a fault, and which must stay closed?",["A relay measures current, voltage or both and sends the signal that opens a breaker. The team chooses the relays for the new line, the buses, the transformers and the feeders. It draws the wiring and calculates the settings, such as the current at which a relay acts. The settings for the new line have to be coordinated with the relays at its other end. The team also designs the controls that let operators switch the breakers from the control center.","Another name is protection and controls engineering. American Electric Power (AEP) uses the letters PCE for its <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://docs.aep.com/docs/requiredpostings/TransmissionStudies/Requirements/AEP_Interconnection_Requirements_Rev8.pdf\">Protection and Control Engineering department</a>."],["To the test crew: the wiring drawings and the relay settings. The crew checks the wiring and the relays against them before the substation goes into service."]]
];
// What each team does in the drawing, in one line.
const mapLines=[
 ["dist","Distribution planning","sees that the old substation will be too small in six years."],
 ["t2","Transmission planning","finds the point where the grid can supply a new one."],
 ["sub","Substation design","chooses the equipment and its place on the site."],
 ["line","Transmission line engineering","proposes routes and keeps the wire high enough."],
 ["t1","Protection and control","decides which breakers open after a fault."]
];
const teamIntro="When a power utility builds a new substation, five engineering teams often share the work. Follow them through a made-up project for a growing town in Texas. Transmission lines carry power over long distances at high voltage. A distribution substation is the site where transformers lower this voltage for the feeders, the lines that serve the neighborhoods.";
const teamOrder=[
 "This order is our own summary, because no single source shows all of it. The last three teams often work at the same time, and utilities divide and name the work in different ways.",
 "Other teams buy the land, get the permits, plan the fiber optic links and build the substation and the line. A section of the existing transmission line may have to be out of service while the new one is connected. In most of Texas, the grid operator ERCOT has to approve this outage first. See <a href=\"#module-27/lesson-42\">Lesson 27-42</a> for who decides on a new line."
];
const planningMeets=[
 "Distribution planning can often add a feeder, or shift load from one feeder to another, without transmission planning. A new or larger substation can change where the transmission grid delivers power, and how much, so transmission planning joins the project. It uses the load forecast of distribution planning, often along with a forecast of its own. The two teams share their studies.",
 "Some companies have both teams. Elsewhere, one team belongs to the local distribution utility and the other to the owner of the transmission grid. In the United States, reliability standard FAC-002 requires larger distribution utilities to cooperate on the studies when they connect new facilities to the transmission grid."
];
const teamSources=[
 ["NREL and PNNL · Utility Distribution Planning 101 (2019)","https://eta-publications.lbl.gov/sites/default/files/5._coddington_and_schneider_utility_planning_101.pdf"],
 ["Southern California Edison · Distribution planning process","https://www.sce.com/factsheet/distribution-planning-process-customer-fact-sheet"],
 ["Bonneville Power Administration · Meet the engineers developing the future of the Northwest grid (2023)","https://www.bpa.gov/about/newsroom/news-articles/2023/20230220-meet-the-engineers-developing-the-future-of-the-northwest-grid"],
 ["Bonneville Power Administration · Conductors and line engineering (2024)","https://www.bpa.gov/about/newsroom/news-articles/2024/20240119-wiring-the-evolving-grid-new-conductors-offer-greater-capacity-with-less"],
 ["American Electric Power · Design packages for station, line, and protection and control (2023)","https://docs.aep.com/docs/requiredpostings/TransmissionStudies/docs/2023/OTB_Guidelines_Revision_Four_Final.pdf"],
 ["American Electric Power · Requirements for new connections, revision 8","https://docs.aep.com/docs/requiredpostings/TransmissionStudies/Requirements/AEP_Interconnection_Requirements_Rev8.pdf"],
 ["Public Utility Commission of Texas · Landowners and transmission line cases","https://www.cpsenergy.com/content/dam/corporate/en/Documents/Infrastructure/howard-solstice/Landowners-and-Transmission-Line-Cases-at-the-PUC-English-ada-226261.pdf"],
 ["Texas Utilities Code, chapter 37 · When a line needs approval, section 37.052","https://tcss.legis.texas.gov/resources/UT/htm/UT.37.htm"],
 ["ERCOT · Protocols, section 3 with the rules for outages (December 2026)","https://www.ercot.com/files/docs/2025/09/01/03-120126_Nodal.docx"],
 ["NERC · Standard FAC-002-4 on connecting new facilities","https://www.nerc.com/globalassets/standards/reliability-standards/fac/fac-002-4.pdf"],
 ["NERC · Standard TPL-001-5.1 on transmission planning, table 1","https://www.nerc.com/globalassets/standards/reliability-standards/tpl/tpl-001-5.1.pdf"],
 ["NERC · Glossary with the term Consequential Load Loss","https://www.nerc.com/glossary-of-terms"]
];
// The lesson that comes closest to the question of each team.
const closest=[[10,"distribution planning"],[22,"transmission planning"],[9,"substations"],[16,"lines"],[7,"protection"]];
// The example project as a map. Gray is there today, yellow is new.
function gridMap(){
 const {svg,text,line,rect,circle,box,ground,poly,INK}=GridArt,now=INK.steel,planned=INK.warn;
 const pole=(x,y,color)=>line(x-7,y,x+7,y,{color,width:2});
 const breaker=(x,y)=>rect(x-5,y-5,10,10,{fill:INK.bg,color:planned,r:0,width:2,mark:"breaker"});
 const team=(x,y,n)=>circle(x,y,11,{fill:INK.wire,color:INK.bg})+text(x,y+5,n,{size:14,bold:true,plain:true,color:INK.bg,mark:"team"});
 const house=x=>rect(x-9,273,18,13,{fill:INK.fill,color:INK.soft,r:0})+poly([[x-12,273],[x,262],[x+12,273]],{color:INK.soft,fill:INK.fill,close:true});
 return svg(340,326,"Map of the example project. A transmission line runs across the top. An old line leads to the old substation, which feeds the town. A new line leads from the connection point to the new substation, which feeds the same town. The numbers 1 to 5 show where each team works.",
 text(12,20,"transmission line",{anchor:"start",color:INK.soft}),line(8,44,332,44,{color:now,width:3}),[24,104,144,184,316].map(x=>line(x,37,x,51,{color:now,width:2})),
 line(64,44,64,112,{color:now,width:3}),[66,88].map(y=>pole(64,y,now)),box(12,112,104,44,["old substation","85% full"],{color:now}),
 line(258,44,258,160,{color:planned,width:3}),[92,114].map(y=>pole(258,y,planned)),circle(258,44,6,{fill:planned}),breaker(258,66),breaker(258,142),
 text(236,97,["new line,","4 miles"],{anchor:"end",color:planned}),box(206,160,104,44,["new","substation"],{color:planned,width:2}),
 line(64,156,64,236,{color:now,width:2}),line(64,236,163,236,{color:now,width:2}),line(258,204,258,236,{color:planned,width:2}),line(258,236,194,236,{color:planned,width:2}),
 [64,97,130,163,194,226,258].map((x,i)=>line(x,236,x,264,{color:i<4?now:planned,width:1.6})+house(x)),ground(8,332,286,8),
 text(170,314,"growing town",{color:INK.soft}),text(76,226,"feeders",{anchor:"start",color:INK.soft}),
 team(40,200,1),team(258,20,2),team(186,182,3),team(284,103,4),team(284,66,5),team(284,142,5));
}
function gridCompare(){
 const paras=list=>list.map(t=>'<p>'+t+'</p>').join(""),text=list=>'<div class="grid-text">'+paras(list)+'</div>';
 return '<div class="etrail">'+btn("paths","Career paths")+ico("next")+btn("family-grid","Power systems")+ico("next")+'<b>Five grid teams</b></div>'+title("How five grid teams share a project")+'<p>'+teamIntro+'</p>'+
 '<figure class="grid-map">'+gridMap()+'<figcaption>Gray is there today, yellow is new. The short bars are poles. The squares are circuit breakers, which switch off the new line after a fault, such as a short circuit. Not to scale.</figcaption></figure>'+
 '<ol class="grid-lines">'+mapLines.map(([id,name,does])=>'<li>'+btn("jump-"+id,name,"elink")+' '+does+'</li>').join("")+'</ol>'+text(teamOrder)+
 '<ol class="grid-teams">'+gridTeams.map(([id,name,question,project,passes])=>'<li data-group="'+id+'"><h2>'+name+'</h2><p>'+question+'</p><dl><div><dt>In this project</dt><dd>'+paras(project)+'</dd></div><div><dt>Passes on</dt><dd>'+paras(passes)+'</dd></div></dl>'+go("open-"+id,"Career path: "+name)+'</li>').join("")+'</ol>'+
 '<section class="dest"><h2>Where the two planning teams meet</h2>'+text(planningMeets)+'</section>'+
 '<p class="grid-choice">Which of the five questions would you like to work on? Try the lesson that comes closest: '+closest.map(([n,team],i)=>(i===closest.length-1?" or ":i?", ":"")+'<a href="#module-27/lesson-'+n+'">27.'+n+'</a> for '+team).join("")+'.</p>'+
 '<details class="source17"><summary>Sources</summary><p>EE Review made up the town, its load and growth, the limit of the old substation and the four miles.</p><ul class="grid-sources">'+teamSources.map(([name,url])=>'<li><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+'</a></li>').join("")+'</ul></details>'+
 foot(go("field-12","Lessons on power systems"),go("paths","All career paths"));
}
// What job postings of the five teams list, read in December 2026 on the pages of the employers, and for National Grid on the page of a university.
// They are not linked, because postings expire.
const firstJob={
 dist:"In December 2026, Entergy posted a job that is open to beginners and to experienced engineers. They study the power flow in the feeders, choose and set the equipment along them, plan switching and look into power quality problems. They also help after storms, sometimes out of town, and can be called at any hour. Ask about storm duty in the interview.",
 t2:"New engineers in a National Grid program for graduates, posted in November 2026, keep the computer models of the grid up to date, check the data in them and support studies of power flow and short circuits.",
 sub:"Entergy collects applications for future jobs in substation design. The posting from December 2026 is open to beginners and to experienced engineers. They lay out the site and the buses, design the grounding and the foundations, and specify and order the equipment. They also review the work of design contractors and help during construction.",
 line:"In December 2026, American Electric Power posted a job in line engineering that is open to beginners and to experienced engineers. It is written for civil engineers and asks for a degree in civil engineering or a related field. They plan projects, choose structures, review soil reports, design foundations and check the tension, the sag and the clearance of the wire. They design with the program PLS-CADD.",
 t1:"The posting that EE Review read is not for beginners. In December 2026, American Electric Power looked for engineers who typically have four or more years of experience. They design the protection of substations, calculate relay settings and study short circuits. They also help to put new equipment into service and analyze the records of faults."
};



function searchView(){
 return title("Search EE Review")+'<label class="efind">'+ico("search")+'<input type="search" aria-label="Find a topic" placeholder="Try RC, impedance or protection"></label><div class="elist eshort" id="eed-results" aria-live="polite"></div>';
}
// The description of a topic without the sentence that points to another topic.
// Words that readers type and the course does not use. Add a word to the entry that it should find.
const otherWords={"field-20":"music sound stereo hifi guitar synthesizer synth pedal effects turntable vinyl","pick-1.18":"LM358 LM324 LM2904 single supply crossover distortion phase reversal pull-down Darlington","pick-8.8":"synthesizer synth VCO VCF","pick-16.10":"synthesizer synth","pick-2.11":"synthesizer synth","pick-16.17":"stompbox overdrive fuzz effects","pick-29.15":"buck converter switch node SW via vias hot loop ringing EMI","pick-39.1":"synthesizer synth VCO","pick-39.2":"synthesizer synth VCF","pick-39.3":"synthesizer synth envelope ADSR VCA","pick-39.4":"synthesizer synth LFO","pick-39.5":"synthesizer synth beat bpm rhythm melody metronome","pick-10.17":"python csv log verdict yield test data automation","pick-10.18":"python scpi pyvisa visa instrument multimeter automation","pick-24.15":"python yield drop fixture drift root cause production log","pick-39.6":"guitar effects pedal stompbox analog delay repeater repeaters bucket brigade BBD","pick-39.7":"guitar effects pedal stompbox wah crybaby Miller inductor coil resonance","pick-39.8":"guitar effects pedal stompbox phaser phase shifter all-pass notch JFET 2N5457 MMBF5457","pick-39.9":"guitar effects pedal stompbox fuzz germanium OC44 AC128 pedalboard","pick-39.10":"synthesizer synth VCO tempco exponential converter drift tuning"};
// The number of letters to change, add or remove to get from one word to the other.
const apart=(a,b)=>{let row=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let left=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const up=row[j];row[j]=Math.min(up+1,row[j-1]+1,left+(a[i-1]!==b[j-1]));left=up}}return row[b.length]};
let lastFind="";
const aboutTopic=i=>fields[i][1].replace(/ For [^.]*, see [^.]*\./,"");
function findResults(v,page=0){
 let entries=[["lessonunit-timer","Bare-metal C · Timers and pins","Embedded systems · Guided lab","embedded firmware GPIO peripheral microcontroller programming registers bare metal C interrupt timer divider driver pin mux"],["scope","Oscilloscope techniques","Equipment lab · Learner","scope digital CRT lab trigger volts per division equipment"],["tuned","Single-tuned MOSFET amplifier","Design lab · RF","single tuned design amplifier LC tank Q gain frequency resonance MOSFET tuned bandwidth"],["basics","Voltage and current","Guided lab · Circuit analysis","voltage current resistance beginner ohms law basics"],["ac","AC circuits and phasors","Prerequisite · Power systems","phasor phase angles rms power factor"],["compare","How five grid teams share a project","Career paths · Power systems","compare grid careers five utility engineering teams share a project distribution planning transmission planning substation station engineering transmission line design protection and controls"],["lesson","RC low-pass filter","Lesson · Circuit analysis","sine RC time filter example passive"],["practice","Practice","Guided labs within lessons","replay experiments"],["learn","Learn","All topics and modules with their lessons","start beginner first circuits subjects topics lessons modules engineering foundations"],["interviews","Interviews","Practice by topic or career path","interview questions prep"],["projects","Projects","One project for each career path","project portfolio"],["path","Learning path",LEARNING_PATH.total()+" steps in four semesters","order steps start semester"],["paths","Career paths","By discipline or industry","work career roles industry specialization"],...Object.entries(book).map(([k,t])=>["topic-"+k,t[0],"Reference · "+t[3],t[2]]),...Object.entries({...disciplines,...industries}).map(([k,v])=>["family-"+k,v[0],industries[k]?"Industry":"Discipline",v[1]]),...catalog.map(r=>["open-"+r.id,r.name,"Career path · "+disciplines[r.discipline][0],r.cluster+" "+r.summary+" "+r.ind.map(k=>industries[k][0]).join(" ")]),...fields.map((t,i)=>["field-"+i,t[0],"Topic · "+subjectInfo[i][0],aboutTopic(i)+" "+subjectInfo[i][2].join(" ")+" "+subjectInfo[i][3].flat().join(" ")+(i===12?" AEP ERCOT NERC protection coordination planning TPL":"")]),...["rc",...Object.keys(units)].map(k=>["repeat-"+k,unitName(k),"Guided lab",k==="rc"?"filter amplitude frequency sine bode gain":units[k][1]])];
 entries.push(["fe","FE Electrical and Computer","Study guide · NCEES","FE exam study guide fundamentals of engineering exam prep"],["ref","FE &amp; PE reference handbooks","NCEES · Official exam resources","handbook reference electrical computer engineering exam free download myncees pdf power electronics controls communications standards"],...feTopics17.map(([n,r,topics],i)=>["fesel-"+i,n,"FE exam · "+r+" questions",topics.replaceAll("|"," ")]),...summaries5);
 for(const [key,label,,,cases] of interviewSets){
  entries.push(["round-"+key,label,"Interview practice · "+cases.length+" cases","interview questions follow up "+cases.map(c=>c[0]).join(" ")]);
 }
 for(const [id,spec] of Object.entries(examTargets)){
 const terms=spec.groups.map(([name,,rows])=>[name,...rows.map(r=>r[0])].join(" ")).join(" ");
 entries.push(["exammap-"+id,spec.name,"Study map · Course coverage and problems","ncees exam practice topics gaps specification "+(id==="ecc"?"ecc ":"")+terms]);
 }
 for(const [id,name,rows] of outline5)entries.push(["module-"+id,"Module "+id+" · "+name,rows.length+" lessons · "+fields[homeOf(id)][0],""]);
 const compact=t=>t.normalize("NFKC").toLowerCase().replace(/&/g," and ").replace(/[-–—]/g," ").replace(/[’']/g,"").trim().split(/\s+/).join(" ");
 const query=compact(v);
 const alias={"learn":"learn","interview":"interviews","interviews":"interviews","interview questions":"interviews","project":"projects","projects":"projects","practice":"practice","labs":"practice","learning path":"path","career paths":"paths","careers":"paths","subjects":"learn","topics":"learn","lessons":"learn","modules":"learn","reference":"ref","fe":"fe","fe exam":"fe","fe prep":"fe","pe":"ref","pe exam":"ref","pe power":"exammap-power","pe computer":"exammap-computer","pe ecc":"exammap-ecc","exam coverage":"exammap-fe","study map":"exammap-fe","handbook":"ref","silicon validation":"family-silicon","post silicon validation":"family-silicon","nerc":"field-12","aep":"family-grid","aerospace":"family-flight","power electronics":"family-conversion","marine":"family-sea","p and c":"open-t1","p c":"open-t1","p&c":"open-t1","protection and control":"open-t1","protection and controls":"open-t1","protection and control engineering":"open-t1","protection and controls engineering":"open-t1","p and c engineering":"open-t1","pce":"open-t1","distribution planning":"open-dist","station engineering":"open-sub","substation engineering":"open-sub","transmission line engineering":"open-line","transmission line design":"open-line","line design":"open-line","t planning":"open-t2","tplanning":"open-t2","transmission planning":"open-t2","phasors":"ac","voltage and current":"basics","rc filter":"topic-rc","cutoff":"topic-rc","cutoff frequency":"topic-rc"};
 // The number of a lesson, written 5-7, 5.7 or lesson 5-7. This lesson comes first. After it come only entries that have the same number in their text, such as 4-20 mA.
 const [,no1,no2]=query.replace(/\u2060/g,"").match(/^(?:lesson |module )?(\d{1,2})(?:\.| | lesson )(\d{1,2})$/)||[],numbered=no1&&pickRow5(+no1+"."+ +no2)?"pick-"+ +no1+"."+ +no2:null;
 const sameNumber=numbered&&new RegExp("(?:^|[^\\d.–-])"+ +no1+"[-–.]"+ +no2+"(?![\\d.–-])");
 const top=numbered||(Object.hasOwn(alias,query)?alias[query]:/^module \d+$/.test(query)?query.replace(" ","-"):null);
 const phrase=top==="open-t1"?"protection and control":top==="open-t2"?"transmission planning":query;
 let terms=phrase.split(" ").filter(w=>w!=="and"),told="";
 const single=w=>{w=w.replace(/[^a-z0-9]+$/,"");return w.length>3?w.replace(/ies$/,"y").replace(/(ss|sh|ch|x|bus)es$/,"$1").replace(/([^isu])s$/,"$1"):w};
 const holds=(words,w)=>words.some(token=>w.length<3?token.replace(/[^a-z0-9]/g,"")===w:token.includes(w)||single(token).includes(single(w)));
 const bag=entries.map(e=>compact(e.slice(1).join(" ")+" "+(otherWords[e[0]]||"")).split(" "));
 const find=()=>entries.filter((e,i)=>{
 const words=bag[i];
 if(e[0]===top)return true;
 if(numbered)return sameNumber.test(e.slice(1).join(" ").replace(/\u2060/g,""));
 if(top==="open-t1")return ["compare","topic-ct","field-12"].includes(e[0]);
 if(top==="open-t2")return ["compare","field-12","topic-power"].includes(e[0]);
 return terms.every(w=>holds(words,w));
 });
 let matches=find();
 if(query&&!matches.length){
 // Nothing has all the words. Mend a word that no entry has. Then leave one word out.
 const asked=terms,all=[...new Set(bag.flat().map(w=>w.replace(/[^a-z0-9]/g,"")))].filter(w=>w.length>3),known=w=>bag.some(words=>holds(words,w));
 const near=w=>all.map(k=>[apart(w,k),k]).filter(([d])=>d<=(w.length<8?1:2)).sort((x,y)=>x[0]-y[0]||(x[1][0]!==w[0])-(y[1][0]!==w[0]))[0]?.[1];
 const mended=terms=asked.map(w=>w.length<4||known(w)?w:near(w)||w);matches=find();
 for(let i=mended.length-1;i>=0&&mended.length>1&&!matches.length;i--){terms=mended.filter((_,j)=>j!==i);matches=find()}
 if(matches.length)told='<p class="enote">Nothing has '+(asked.length>1?"all of the words":"the word")+' “'+caseText(asked.join(" "))+'”. These results are for “'+caseText(terms.join(" "))+'”.</p>';
 }
 const hits=text=>{const words=compact(text).split(" ");return terms.every(w=>holds(words,w))},inTitle=e=>hits(e[1]);
 // Topics come first: those with the words in their name or short line, then those whose description has them, then the rest. A module with the words in its name follows.
 const rank=e=>e[0]===top?0:e[0].startsWith("field-")?(inTitle(e)?.9:hits(e[1]+" "+e[2])?1:hits(aboutTopic(+e[0].slice(6)))?1.3:1.6):e[0].startsWith("module-")?(inTitle(e)?1.7:3.5):/^(pick|lessonunit|topic)-|^(lesson|basics|ac|scope|tuned)$/.test(e[0])?(inTitle(e)?2:3):4;
 if(query)matches.sort((x,y)=>rank(x)-rank(y));
 const n=matches.length,offset=page*18,limit=v.trim()?18:8;
 const count=v.trim()&&n?'<div class="pager17"><span>'+(offset+1)+'–'+Math.min(n,offset+limit)+' of '+n+' results</span></div>':"";
 const turn=(page?btn("findpage-"+(page-1),"Previous results","elink"):"")+(n>offset+limit?btn("findpage-"+(page+1),"Next results","elink"):"");
 q("#eed-results").innerHTML=told+count+(matches.slice(offset,offset+limit).map(e=>list(...e)).join("")||'<p>Nothing found for “'+caseText(v.trim())+'”. Check the spelling, or try one word such as filter, amplifier or USB. '+btn("learn","See all topics","elink")+'</p>')+(turn?'<div class="pager17">'+turn+'</div>':"");
}
const observer=new ResizeObserver(()=>{arrangeBench17();paint17();redraw();drawBus();paint5();drawTank()});
function defaultScope(){return {...Panel7.setup(0),v:2,view:0,kind:0,analog:freshAnalog(),rf:0,cap:85,load:2,drive:10,quiz:-1,task:-1,source:10}}
function restoreScope(to,raw){
 restoreAnalog6(to.analog,raw.analog);
 for(const [k,[a,b,incr=1]] of Object.entries(bounds5)){
 const v=raw[k],n=(v-a)/incr;
 if(Number.isFinite(v)&&v>=a&&v<=b&&Math.abs(n-Math.round(n))<1e-6)to[k]=v;
 }
 if(raw.source===24)to.source=24;
}
function resetScope(resetCircuit){
 const s=state.scope;
 const keep={kind:s.kind,rf:s.rf,cap:s.cap,load:s.load,drive:s.drive,quiz:s.quiz,source:s.source,view:s.view};
 Object.assign(s,defaultScope(),keep,Panel7.setup(s.rf));run7=Panel7.fresh();
 const view=state.scope.kind&&host.clientWidth<=695?1:0;
 s.analog=freshAnalog(s.rf);s.analog.view=view;
 if(resetCircuit){
 if(s.rf){Object.assign(s,{cap:85,load:2,drive:10})}
 else Object.assign(state,{r:10,c:22,f:1000});
 }
}
function tankModel(){
 const s=state.scope,L=2.533e-6,C=(15+s.cap)*1e-12,R=1/(1/8000+1/(1000*s.load)),f0=1/(2*Math.PI*Math.sqrt(L*C)),bw=1/(2*Math.PI*R*C);
 const peak=.005*R,at=f=>{const w=2*Math.PI*f,x=R*(w*C-1/(w*L));return {g:peak/Math.hypot(1,x),phase:-Math.PI-Math.atan(x)}};
 const mid=Math.hypot(f0,bw/2);
 return {R,f0,bw,peak,at,lo:mid-bw/2,hi:mid+bw/2,Q:f0/bw,...at(s.drive*1e6)};
}
function benchSignal(){
 const s=state.scope;
 if(s.rf){
 const z=tankModel();
 return {a:[.01*z.g,.01],phase:[z.phase,0],f:s.drive*1e6,volts:[.005,.01,.02,.05,.1,.2],seconds:(s.kind?[2,5,10,20,50,100,200]:[2,4,10,20,40,100,200]).map(n=>n*1e-9)};
 }
 const x=2*Math.PI*state.f*state.r*state.c*1e-6;
 return {a:[1/Math.hypot(1,x),1],phase:[-Math.atan(x),0],f:state.f,volts:[.05,.1,.2,.5,1,2],seconds:(s.kind?[20,50,100,200,500,1000,2000]:[20,40,100,200,400,1000,2000]).map(n=>n*1e-6)};
}
const vv5=Panel7.volts,tt5=Panel7.time;
// The driver in assets/scope-panel.js handles the panel, here and in the lessons.
const bench7=Panel7.drive(host,{s:()=>state.scope,run:()=>run7,live:benchSignal,changed:()=>persist(),painted:results5});
function scopeInputs(){
 const s=state.scope,sets=s.rf?[["drive","Input frequency",7,14,.05,"MHz"],["cap","Tuning capacitor",55,125,5,"pF"],["load","Load",.5,8,.5,"kΩ"]]:[["f","Input frequency",200,2000,50,"Hz"],["r","Resistance",1,22,1,"kΩ"],["c","Capacitance",1,47,1,"nF"]];
 return '<div class="eknobs stimulus5">'+sets.map(([k,name,a,b,step,unit])=>'<label><span>'+name+'<output data-stimval="'+k+'"></output></span><input type="range" aria-label="'+name+'" data-stim="'+k+'" data-u="'+unit+'" min="'+a+'" max="'+b+'" step="'+step+'" value="'+(s.rf?s[k]:state[k])+'"></label>').join("")+'</div>';
}
function freshAnalog(rf=false){
 return {av1:rf?3:0,av2:rf?6:0,av1Trim:0,av2Trim:0,at:rf?6:3,atTrim:0,ap1:0,ap2:0,apx:0,intensity:10,focus:0,illum:8,al:0,mag:false,ch:3,fall:false,ground1:false,ground2:false,invert:false,source:2,auto:false,delay:12,bl:0,bfall:false,bsrc:0,bt:rf?6:5,mode:"main",holdoff:0,part:"at",view:0};
}
const ranges6={ap1:[-16,16],ap2:[-16,16],av1:[0,6],av2:[0,6],av1Trim:[0,15],av2Trim:[0,15],at:[0,6],atTrim:[0,15],apx:[-16,16],intensity:[0,10],focus:[-8,8],illum:[0,10],al:[-24,24],delay:[0,40],bl:[-24,24],holdoff:[0,20],bt:[0,6],ch:[1,4],bsrc:[0,3],source:[0,2],view:[0,3]};
const dialNames6={at:"A · Time / div",atTrim:"A · Red fine adjustment",av1:"CH 1 · Volts / div",av1Trim:"CH 1 · Red fine adjustment",av2:"CH 2 · Volts / div",av2Trim:"CH 2 · Red fine adjustment",ap1:"CH 1 · Position",ap2:"CH 2 · Position",apx:"Horizontal position",al:"A · Trigger level",holdoff:"A · Holdoff",delay:"Delay time position",bt:"B · Time / div",bl:"B · Trigger level",intensity:"Trace intensity",illum:"Grid illumination",focus:"Focus"};
function restoreAnalog6(a,raw){
 if(!raw||typeof raw!=="object")return;
 for(const [k,[lo,hi]] of Object.entries(ranges6))if(Number.isInteger(raw[k])&&raw[k]>=lo&&raw[k]<=hi)a[k]=raw[k];
 for(const k in a)if(typeof a[k]==="boolean"&&typeof raw[k]==="boolean")a[k]=raw[k];
 if(["main","delayed","mix","inten"].includes(raw.mode))a.mode=raw.mode;
 if(Object.hasOwn(dialNames6,raw.part))a.part=raw.part;
}
function analogFront6(){
 const a=state.scope.analog;
 const controls='<div class="precision6"><label><span>Adjust</span><select id="knobList6" aria-label="Choose an analog control">'+Object.entries(dialNames6).map(([k,v])=>'<option value="'+k+'" '+(k===a.part?'selected':'')+'>'+v+'</option>').join("")+'</select></label><div class="adjust6">'+btn("counter6","−","ebutton",'aria-label="Turn the selected knob counterclockwise"')+'<output id="aKnob6" aria-live="polite"></output>'+btn("clock6","+","ebutton",'aria-label="Turn the selected knob clockwise"')+'</div>'+btn("analogreset",ico("reset")+"Reset panel","elink")+'</div>';
 return '<div class="analog6"><div class="partView6"><strong>Dual trace</strong>'+modes("aview-",["Full panel","Volts","Screen","Sweep"],a.view,"emodes")+'</div><div class="frame6"><div class="real6"></div><svg class="monitor6" viewBox="164 5 341 274" aria-label="Enlarged CRT" role="img"><use href="#analog-panel" clip-path="url(#frontCRT6)"/></svg></div><div class="aRead6" aria-live="polite"></div>'+controls+'<p class="hinted">Choose Volts or Sweep to enlarge the controls. Drag a dial vertically or use − / +. The outer ring sets the scale. Turn the red center fully clockwise for calibrated readings.</p></div>';
}
function setupAnalog6(){
 const mount=q(".real6");if(!mount)return;
 mount.append(q("#template6").content.cloneNode(true));
 const panel=q("#analog-panel");
 const controls=panel.querySelectorAll("[data-key],[data-dial]");
 const holder=q(".precision6");
 const showKey=document.createElement("select");showKey.id="allkeys6";showKey.setAttribute("aria-label","Analog scope switches");
 showKey.add(new Option("Panel switches…",""));
 for(const el of controls){
 const k=el.dataset.key,d=el.dataset.dial;
 if(k){
 showKey.add(new Option(({ch1:"Display channel 1",ch2:"Display channel 2",alt:"Alternate channels",add:"Add channels",invert:"Invert channel 2",ground1:"CH 1 · DC / Ground",ground2:"CH 2 · DC / Ground",src1:"A source · CH 1",src2:"A source · CH 2",ext:"A source · External",auto:"Auto trigger",norm:"Normal trigger",main:"A sweep",delayed:"B sweep",mix:"Mixed sweep",inten:"Intensify B window",bsource:"B source",bslope:"B slope",aslope:"A slope",areset:"Reset panel",mag:"×10 magnification"})[k],k));
 el.addEventListener("click",()=>switch6(k));continue
 }
 let origin=0,drag=false;
 el.onpointerdown=e=>{
 if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);origin=e.clientY;drag=false;
 state.scope.analog.part=d;q("#knobList6").value=d;drawAnalog6();
 };
 el.onpointermove=e=>{
 if(!el.hasPointerCapture(e.pointerId))return;
 const n=Math.trunc((origin-e.clientY)/9);
 if(n){origin-=n*9;drag=true;turn6(d,n,false)}
 };
 el.onpointerup=e=>{if(!el.hasPointerCapture(e.pointerId))return;
 if(!drag){const [min,max]=runs6(d);turn6(d,e.shiftKey||state.scope.analog[d]===(d.endsWith("Trim")?min:max)?-1:1,false)}
 persist()};
 el.onwheel=e=>{if(!e.deltaY||!e.shiftKey||e.ctrlKey)return;e.preventDefault();turn6(d,-Math.sign(e.deltaY))};
 }
 holder.append(showKey);
 const scale=q('[data-dial="at"]');if(scale)scale.setAttribute("aria-label","Sweep time per division");
}
function runs6(k){return k==="bt"?[state.scope.analog.at,6]:ranges6[k]}
function turn6(k,delta,save=true){
 const a=state.scope.analog,[min,max]=runs6(k);
 a.part=k;q("#knobList6").value=k;
 a[k]=Math.max(min,Math.min(max,a[k]+(k.endsWith("Trim")?-delta:delta)));drawAnalog6();if(save)persist();
}
function switch6(k){
 const a=state.scope.analog;
 if(k==="areset")state.scope.analog={...freshAnalog(state.scope.rf),view:a.view};
 if(["ch1","ch2","alt","add"].includes(k))a.ch=1+["ch1","ch2","alt","add"].indexOf(k);
 if(["mag","ground1","ground2","invert"].includes(k))a[k]=!a[k];
 if(["src1","src2","ext"].includes(k))a.source=["ext","src1","src2"].indexOf(k);
 if(["auto","norm"].includes(k))a.auto=k==="auto";
 if(["main","inten","mix","delayed"].includes(k))a.mode=k;
 if(k==="aslope")a.fall=!a.fall;if(k==="bslope")a.bfall=!a.bfall;
 if(k==="bsource")a.bsrc=(a.bsrc+1)%4;
 drawAnalog6();persist();
}
function view6(){
 const a=state.scope.analog,svg=q(".whole6");if(!svg)return;
 const views=["-23 -4 742 346","-23 -4 186 346","161 -4 345 330","504 -4 214 330"];
 svg.setAttribute("viewBox",views[a.view]);views[a.view].split(" ").forEach((v,i)=>q("#area6").setAttribute(["x","y","width","height"][i],v));q(".frame6").dataset.view=a.view;
 for(let j=0;j<4;j++)q('[data-action="aview-'+j+'"]').setAttribute("aria-pressed",String(a.view===j));
 q("#knobList6").value=a.part;
}
function drawAnalog6(){
 const s=state.scope,a=s.analog,svg=q(".whole6");if(!svg)return;
 view6();
 const one=id=>svg.querySelector("#"+id),set=(id,k,v)=>one(id).setAttribute(k,String(v)),text=(id,v)=>{one(id).textContent=v};
 const key=k=>svg.querySelector('[data-key="'+k+'"]'),press=(k,on)=>key(k).setAttribute("aria-pressed",String(on));
 const caption=(k,v)=>{key(k).querySelector("text").textContent=v;key(k).setAttribute("aria-label",v)};
 const volts=[500,200,100,50,20,10,5],times=[2000,1000,500,200,100,50,20],sig=benchSignal();
 const unit=s.rf?"ns":"µs",base=s.rf?1e-9:1e-6,period=1/(sig.f*base),theta=2*Math.PI/period;
 const scale=k=>(k==="at"?times:volts)[a[k]]*(1+a[k+"Trim"]/10);
 const amp=[0,a.ground1?0:sig.a[0]*1e3,a.ground2?0:sig.a[1]*1e3,0],phase=[0,sig.phase[0],0,0];
 const dv=s.rf?1:50,level=a.al*dv,lock=Math.abs(level)<amp[a.source],angle=(lev,source,fall)=>(fall?Math.PI-Math.asin(lev/amp[source]):Math.asin(lev/amp[source]))-phase[source];
 const start=lock?angle(level,a.source,a.fall):a.auto?0:NaN;
 const main=scale("at"),mag=a.mag?10:1;
 a.bt=Math.max(a.at,a.bt);
 const late=times[a.bt];
 let delay=a.delay*main/4;
 const sync=a.bsrc===0||Math.abs(a.bl*dv)<amp[a.bsrc];
 if(a.bsrc&&sync&&Number.isFinite(start)){
 const target=angle(a.bl*dv,a.bsrc,a.bfall),cycle=2*Math.PI;
 let remainder=(target-start-delay*theta)%cycle;if(Math.abs(remainder)<1e-10||Math.abs(Math.abs(remainder)-cycle)<1e-10)remainder=0;
 delay+=((remainder+cycle)%cycle)/theta;
 }
 const live=sync&&delay<10*main&&Number.isFinite(start),only=a.mode==="delayed",mix=a.mode==="mix"&&live;
 const dt=(only?late:main)/mag,offset=a.apx/4-(mag-1)*5,split=mix?mag*delay/main:Infinity;
 const begin=only?(live?start+delay*theta:NaN):start;
 const range1=scale("av1"),range2=scale("av2");
 function path(which){
 if(!Number.isFinite(begin))return "";
 const cycles=10*dt/period,N=Math.min(16000,Math.max(1000,Math.ceil(cycles*36)));
 let d="";
 for(let j=0;j<=N;j++){
 const div=j/N*10-offset;if(div<0)continue;
 const t=Math.min(div,split)*dt+Math.max(0,div-split)*late/mag;
 const u=begin+t*theta;
 const y1=amp[1]/range1*Math.sin(u+phase[1])+a.ap1/4;
 const y2=amp[2]/range2*(a.invert?-1:1)*Math.sin(u)+a.ap2/4;
 const y=which===2?y2:which===4?y1+y2:y1;
 d+=(d?"L":"M")+(j/N*300).toFixed(2)+" "+(30*(4-y)).toFixed(2);
 }
 return d;
 }
 set("sine","d",path(a.ch));set("sine","stroke-dasharray",a.ch===2?"5 4":"none");set("chTwo","d",a.ch===3?path(2):"");
 set("second","visibility",a.ch===3?"visible":"hidden");
 set("delayWindow","x",30*(offset+mag*delay/main));set("delayWindow","width",300*mag*late/main);
 set("gate","visibility",a.mode==="inten"&&live?"visible":"hidden");
 set("graticule","opacity",.15+.085*a.illum);
 set("beam","filter",a.focus===0?"none":"url(#phosphor)");set("beam","opacity",a.intensity/10);
 set("core","stroke-width",1.85+Math.abs(a.focus)*.55);set("core","opacity",1-Math.abs(a.focus)*.087);set("aled","opacity",Number(lock));
 for(const [j,k] of ["ch1","ch2","alt","add"].entries())press(k,a.ch===j+1);
 for(const [j,k] of ["ext","src1","src2"].entries())press(k,a.source===j);
 for(const k of ["main","inten","mix","delayed"])press(k,a.mode===k);
 for(const k of ["mag","auto","invert"])press(k,a[k]);press("norm",!a.auto);
 for(const k of ["ground1","ground2"]){press(k,!a[k]);caption(k,a[k]?"GND":"DC")}
 caption("aslope",a.fall?"FALLING":"RISING");caption("bslope",a.bfall?"FALLING":"RISING");
 caption("bsource",["DELAY","CH 1","CH 2","EXT"][a.bsrc]);press("bslope",!!a.bsrc);
 const fmt=v=>String(+v.toFixed(3));
 text("sweep-unit6",unit);text("bval",late+" "+unit);text("delayValue",(a.delay/4).toFixed(2));text("aval",level+" mV");
 const occupied=mix?delay+(10-delay/main)*late:only&&live?Math.max(10*main,delay+10*late):10*main;
 const rate=sig.f/Math.ceil((occupied+a.holdoff*500)/period-1e-10);
 text("rate",lock?(rate>=1e6?fmt(rate/1e6)+"M":rate>=1e4?fmt(rate/1e3)+"k":fmt(rate)):"—");
 const display={bt:late+" "+unit+"/div",delay:a.delay/4+" A divisions",bl:a.bl*dv+" mV",holdoff:tt5(a.holdoff*500*base),illum:a.illum*10+"%",intensity:a.intensity*10+"%",al:level+" mV",focus:a.focus===0?"In focus":String(a.focus)};
 for(const k of ["av1","av2","at"]){
 const trim=a[k+"Trim"];set(k+"uncal","opacity",Number(trim>0));
 display[k]=fmt(scale(k))+(k==="at"?" "+unit:" mV")+"/div";display[k+"Trim"]=trim?"UNCAL ×"+fmt(1+trim/10):"CAL";
 }
 for(const k of ["ap1","ap2","apx"])display[k]=a[k]/4+" div";
 for(const k of Object.keys(dialNames6)){
 const el=svg.querySelector('[data-dial="'+k+'"]'),[lo,hi]=runs6(k),n=k.endsWith("Trim")?15-a[k]:a[k];
 const rotation=k.endsWith("Trim")?130-260*a[k]/15:["av1","av2","at","bt"].includes(k)?38*(a[k]-3):k==="bt"?0:240*(n-lo)/(hi-lo)-120;
 el.querySelector(".arm6").setAttribute("transform","rotate("+rotation+")");
 el.querySelector("title").textContent=dialNames6[k]+" · "+display[k];
 el.setAttribute("aria-valuetext",display[k]);
 for(const [attr,val] of [["now",n],["min",lo],["max",hi]])el.setAttribute("aria-value"+attr,val);
 }
 q("#aKnob6").textContent=display[a.part];
 const off1=a.ch!==2&&amp[1]/range1+Math.abs(a.ap1/4)>4,off2=a.ch!==1&&amp[2]/range2+Math.abs(a.ap2/4)>4;
 const trig=!lock?a.auto?"Free run":"No trigger":a.mode!=="main"&&!live?"No B sweep":"Triggered";
 const channels=["","CH 1","CH 2","ALT","ADD"];
 q(".aRead6").innerHTML='<b>'+trig+' · '+channels[a.ch]+'</b><span>CH 1 &nbsp;'+display.av1+'</span><span>CH 2 &nbsp;'+display.av2+'</span><span>'+fmt(dt)+(mix?" / "+fmt(late/mag):"")+" "+unit+'/div</span>';
 const status=q(".condition5");
 if(status)status.textContent=(!lock?"Select a connected trigger source and set the level within its swing.":a.mode!=="main"&&!live?"Check the B sweep delay and trigger source.":a.ch!==4&&(off1||off2)?"Trace off scale. Increase volts per division or adjust the vertical position.":(a.av1Trim||a.av2Trim||a.atTrim)?"UNCAL is on. The readouts include the variable adjustments.":a.ch===3?"ALT alternates between channels. The dashed line identifies the input in this model.":a.ch===4?"ADD sums the two deflections. Use equal scales to compare voltages.":"Input and output use independent vertical scales.");
 svg.setAttribute("aria-label","Learner analog oscilloscope. "+q(".aRead6").textContent+" "+status.textContent);
 refreshStimulus();
 const readings=[["Input peak",vv5(sig.a[1])],["Output peak",vv5(sig.a[0])],["Period",tt5(1/sig.f)],["Output phase",Math.round(Math.atan2(Math.sin(sig.phase[0]),Math.cos(sig.phase[0]))*1800/Math.PI)/10+"°"]];
 q(".results5").innerHTML=readings.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join("");
}
function paint5(){if(q(".whole6"))drawAnalog6();else bench7.paint()}
function results5(){
 const b=benchSignal();
 q(".probes5").dataset.face7=state.scope.face||0;
 const readings=[["Input peak",vv5(b.a[1])],["Output peak",vv5(b.a[0])],["Period",tt5(1/b.f)],["Output phase",Math.round(Math.atan2(Math.sin(b.phase[0]),Math.cos(b.phase[0]))*1800/Math.PI)/10+"°"]];
 q(".results5").innerHTML=readings.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join("");
 refreshStimulus();
}
function refreshStimulus(){
 main.querySelectorAll("[data-stim]").forEach(el=>{
 const k=el.dataset.stim,unit=el.dataset.u,val=withUnit(el.value,unit);
 q('[data-stimval="'+k+'"]').textContent=val;
 el.setAttribute("aria-valuetext",val);el.style.setProperty("--pos",100*(el.value-el.min)/(el.max-el.min)+"%");
 });
}
function scopePage(){
 const s=state.scope;
 const body='<div class="etrail">'+btn("practice","Practice")+ico("next")+'<b>Oscilloscope lab</b></div>'+'<div class="equipTitle">'+title(s.source===24?"Oscilloscope techniques for analog debug":"Oscilloscope techniques")+modes("model5-",["Digital","Analog CRT"],s.kind,"emodes")+'</div>'+
 '<div class="scopeRoutes">'+modes("feed5-",["RC filter","Tuned MOSFET"],Number(s.rf),"etabs")+go(s.rf?"tuned":"lesson","View the circuit")+'</div>'+
 '<p class="probes5"><span><i></i>CH 1 · '+(s.rf?"Drain":"Output")+' · solid</span><span><i></i>CH 2 · '+(s.rf?"Gate":"Input")+' · dashed</span><span>Both referenced to circuit ground</span></p>'+
 '<div class="bench17">'+(s.kind?analogFront6():Panel7.front(s,run7,benchSignal()))+scopeInputs()+'</div><div class="scopeTip">'+(s.kind?'<span class="condition5" role="status"></span><p class="below7">The control layout is inspired by the Tektronix 465. The drawing is our own and is not made or endorsed by Tektronix.</p>':"")+btn("restore5","Reset circuit and panel","elink")+'</div>'+
 '<div class="ereads results5" aria-live="polite"></div><p class="hinted">Calculated signals · '+(s.rf?"10 mV peak at the gate. AC components only.":"1 V peak at the input.")+' Ideal probes. The four values above are calculated from the circuit. They stay right when the picture does not hold still.</p>';
 const trial='<section class="inline-lab"><header>'+ico("labs")+'<h2>Read the time base</h2></header><div class="predict"><p>Each square of the grid is one division (div) wide and one division high. '+(s.kind?"Use A TIME/DIV on the sweep panel. Keep the red fine adjustment at CAL.":"Keys 1 and 2 choose the channel for both Vertical knobs. Channel 1 is chosen at the start, so pressing 1 switches it off. Horizontal Scale changes both channels.")+'</p><h3>What happens when you increase the time per division and keep the same input?</h3>'+choices("scopeanswer",["More cycles fit on screen.","The signal frequency doubles."],s.task)+(s.task===-1?"":'<p class="lab-note '+(s.task===0?"success":"")+'">'+(s.task===0?"Correct. The ten horizontal divisions now span more time. At "+(s.rf?"10 MHz":"1000 Hz")+" you count two cycles at "+(s.rf?"20 ns/div":"200 µs/div")+" and "+(s.kind?"five at "+(s.rf?"50 ns/div":"500 µs/div"):"four at "+(s.rf?"40 ns/div":"400 µs/div"))+".":"The time per division sets how much time the screen shows. The source frequency stays fixed.")+'</p>')+'<p class="hinted">Set '+(s.rf?"10 MHz and 20 ns/div":"1000 Hz and 200 µs/div")+' and count the cycles. Then turn '+(s.kind?"A TIME/DIV to "+(s.rf?"50 ns/div":"500 µs/div"):"Horizontal Scale one step to the left, which gives "+(s.rf?"40 ns/div,":"400 µs/div,"))+' and count again.</p></div></section>';
 return body+trial+(s.kind?"":more("What the marks mean","The numbered marks on the left show 0 V for each channel. The filled mark belongs to the selected channel. A sweep is one pass from left to right. The trigger puts the same point of the wave at the T on top, sweep after sweep, so the picture holds still. The triangle on the right marks the trigger level.")+more("What the lamps mean","Trig'd means triggered. On panel 1, it lights while the scope runs and the wave crosses the trigger level. Ready lights while the scope waits for a crossing. The Tektronix manual does not explain these lamps, so a real scope can differ. On panel 2, the lamp with the name Trig'd belongs to the Mode key. It means that the scope waits for a trigger before it draws.")+more("What the boxes and readings mean","Press the Horizontal box, the Trigger box or the box of the selected channel to open its menu. The real panel 1 needs two taps.</p><p>10 X means that the probe passes on a tenth of the voltage and the scope multiplies it by ten again. With a 1 X probe, this setting has to change to 1 X, or the channel reads ten times too high.</p><p>The phase compares channel 1 with channel 2. If it is negative, channel 1 comes later. A real scope can show the opposite sign, so check which wave rises through 0 V first.")+more("Before you use a real scope","The highest permitted input voltage is printed below the connectors of the real panel. Read it before you connect a probe.</p><p>On most bench instruments, the ground clips of all probes are connected to earth and to each other. A clip on the wrong point can cause a short circuit."))+more("What we changed on these panels","The scale ranges and Fine steps of the digital instrument are our own. The panel figure in the Tektronix quick start manual has no Push label below the horizontal Scale knob, but the manual says that pushing it turns on Fine.</p><p>On the real instrument behind panel 2, the Scale knobs have small waves beside them, the Position and Markers knobs arrows, and Entry a curved arrow. The words with Push are our help. The real screen shows the trigger level on the left, ours on the right.")+more("What is simplified","The analog instrument has a cathode ray tube (CRT) as its screen. ALT combines successive sweeps into one steady picture.</p><p>Both instruments show calculated sine waves. The digital one measures only what it recorded, so below one cycle the maximum can be too low. Noise, sampling effects, bandwidth limits and probe loading are left out.")+pub5(s.source,s.source===24?11:1)+foot(go("lesson","RC filter lesson"),go("tuned","Design a tuned amplifier"));
}
function tunedPage(){
 const s=state.scope;
 const build='<article class="estack"><h2>Design for 10 MHz</h2><p>A single-tuned amplifier uses one resonator to favor a narrow band of frequencies. Here a common-source MOSFET turns a small gate voltage into drain current. At resonance, the inductor and capacitor currents cancel at the drain, so the same current produces a larger voltage swing.</p>'+
 '<div class="erule"><h3>1 · Set the gain and bandwidth targets</h3><p>Aim for a magnitude of 8 V/V and about 1 MHz of bandwidth. The loaded quality factor Q is the center frequency divided by bandwidth, so aim for Q ≈ 10.</p></div>'+
 '<div class="erule"><h3>2 · Choose a bias point</h3><p>Assume a 5 V supply and a device with transconductance gₘ = 5 mS at the chosen drain current. This means 10 mV of gate signal produces 50 µA of drain signal. Use the device curves or model to set the gate bias. The inductor supplies DC to the drain. Check saturation and swing at both peaks.</p></div>'+
 '<div class="erule"><h3>3 · Tune the parallel LC network</h3><p>Choose L = 2.533 µH. Total capacitance C = 1 / [(2πf₀)²L] ≈ 100 pF. Allow 15 pF for the device and board, then fit about 85 pF. The supply is bypassed, so it is ground for small AC signals.</p></div>'+
 '<div class="erule"><h3>4 · Include the following stage</h3><p>At resonance the gain is −gₘRₚ. For a magnitude of 8, Rₚ must be 1.6 kΩ. Assume 8 kΩ of effective parallel resistance from tank loss and transistor output resistance. A 2 kΩ load in parallel gives 1.6 kΩ. Then BW = 1 / (2πRₚC) ≈ 995 kHz. The minus sign means the drain signal is inverted at resonance.</p></div></article>';
 return '<div class="etrail">'+btn("practice","Practice")+ico("next")+'<b>Tuned MOSFET lab</b></div>'+title("Single-tuned MOSFET amplifier")+'<p>Design a narrowband amplifier and compare the gate and drain signals. G, D and S label the gate, drain and source. <a class="elink" href="#module-21/lesson-17">Lesson 21-17</a> explains the circuit step by step.</p>'+
 '<section class="einstrument"><div class="einstHead"><h3>Common-source stage</h3>'+btn("tunezero",ico("reset")+"Reset design","ecorner")+'</div><div class="tankCanvas"><div><p>AC model · L, C and Rₚ in parallel</p><svg id="tank-net5" role="img"></svg></div><div><p>Gain magnitude (V/V) · Frequency (MHz)</p><svg id="tank-curve5" role="img"></svg></div></div><div class="tankKey"><span>Rₚ includes losses and load</span><span>−3 dB band</span><span>Input tone</span></div>'+scopeInputs()+'<div class="ereads tankResults" aria-live="polite"></div></section>'+
 '<div class="scopeTip"><p class="toneInfo"></p>'+btn("tunedbench",ico("wave")+"Probe on the scope"+ico("link"),"lab-launch")+'</div>'+
 '<p class="hinted">Calculated small-signal response. The source is grounded. The bias network and DC blocking at the load are omitted. The fixed 15 pF estimate is included in C.</p>'+build+
 '<section class="inline-lab"><header>'+ico("labs")+'<h2>Change the load</h2></header><div class="predict"><h3>Reset the design. What happens when you increase the load resistance from 2 to 8 kΩ?</h3>'+choices("tankanswer",["Higher peak gain, narrower band","Lower peak gain, wider band"],s.quiz)+(s.quiz===-1?"":'<p class="lab-note '+(s.quiz===0?"success":"")+'">'+(s.quiz===0?"Correct. With 8 kΩ in parallel with 8 kΩ, Rₚ is 4 kΩ. Peak gain rises to 20 V/V and bandwidth falls to about 398 kHz.":"A larger load resistance draws less current for a given voltage. Recalculate the parallel resistance and the bandwidth.")+'</p>')+'</div></section>'+
 more("What to verify on a physical design","Check inductor self-resonance and loss, the actual load seen at the drain, bias drift, capacitance versus voltage, and input-to-output feedback through the MOSFET. Sweep the response under the intended load. Probe capacitance can move the peak. This example uses a constant transconductance and fixed equivalent losses.")+
 '<p class="hinted">Further reading · <a href="https://ocw.mit.edu/courses/6-976-high-speed-communication-circuits-and-systems-spring-2003/8885340f0efba2784f45b83fa4ac4518_lec6.pdf#page=30" target="_blank" rel="noopener noreferrer">MIT 6.976, tuned amplifiers</a> · <a href="https://web.mit.edu/6.101/www/s2020/handouts/L02_4.pdf#page=2" target="_blank" rel="noopener noreferrer">MIT 6.101, parallel resonance</a></p>'+foot(go("pick-6.3","Common-source basics"),go("tunedbench","Use the oscilloscope"));
}
function drawTank(){
 const net=q("#tank-net5"),svg=q("#tank-curve5");if(!net||!svg)return;
 const s=state.scope,z=tankModel(),n=net.clientWidth,w=svg.clientWidth,h=svg.clientHeight;
 if(!n||!w)return;
 const c="var(--ink)",m="var(--sub)",a="var(--a)",b="var(--b)",l=Math.round(n*.19),x=Math.round(n*.49),r=Math.round(n*.779),p=115;
 const top=31;
 let v=label(x,17,"VDD · AC ground",m,12)+line("M"+l+" 31H"+r+"M"+l+" 115H"+(n-23)+"M"+x+" 31V65m-14 0h28m0 9h-28m14 0V115",c);
 let inductor="M"+l+" 31V47";for(let j=0;j<4;j++)inductor+="a6.5 6.5 0 0 1 0 13";
 v+=line(inductor+"V115",c)+line("M"+r+" 31V47l-6 4 12 8 -12 8 12 8 -12 8 12 8 -6 4V115",c);
 v+=label(l-14,76,"L",m,13,"end")+label(x+20,76,"C",m,13,"start")+label(r+14,76,"Rₚ",m,13,"start");
 v+=line("M"+x+" 115V154h-18m0 -6v12m0 5v12m0 5v12m0 -6h18v24m-12 0h24m-20 5h16m-11 5h6M"+(x-25)+" 150v42M"+(x-25)+" 171H24",c,2);
 v+=line("M"+(x-18)+" 171h18v17",c)+line("M"+(x-11)+" 167l-6 4 6 4",c,1.7);
 for(const j of [x,r])v+=dot(j,115,2.6,c);
 v+=dot(x,31,2.5,c)+dot(n-23,p,3.5,b,"var(--scope)")+dot(24,171,3.5,a,"var(--scope)");
 v+=label(n-17,136,"Output",b,12,"end")+label(15,156,"Input",a,12,"start")+label(x-36,161,"G",m,12)+label(x+13,149,"D",m,12)+label(x+13,197,"S",m,12)+label(x+25,175,"NMOS",c,13,"start");
 net.setAttribute("viewBox","0 0 "+n+" 235");net.setAttribute("aria-label","Grounded-source NMOS with gate input and drain output. Parallel inductance, capacitance and equivalent resistance join the drain to AC ground.");net.innerHTML=v;
 const left=31,right=w-17,bottom=h-30,xx=f=>left+(f-6)*(right-left)/9,yy=g=>bottom-g*(bottom-12)/22;
 let g='<rect x="'+xx(z.lo/1e6)+'" y="12" width="'+(xx(z.hi/1e6)-xx(z.lo/1e6))+'" height="'+(bottom-12)+'" fill="var(--reference)" opacity=".15"/>';
 for(let j=0;j<=20;j+=5)g+=line("M"+left+" "+yy(j)+"H"+right,"var(--grid)",1)+label(left-7,yy(j)+4,j,m,12,"end");
 for(let j=6;j<=15;j++)g+=line("M"+xx(j)+" 12V"+bottom,"var(--grid)",1)+label(xx(j),bottom+19,j,m,11.5);
 let d="";
 for(let j=0;j<=900;j++){const f=6+j/100;d+=(j?"L":"M")+xx(f).toFixed(2)+" "+yy(z.at(f*1e6).g).toFixed(2)}
 g+=line(d,a,2.35)+line("M"+xx(s.drive)+" 12V"+bottom,b,1.5,'stroke-dasharray="4 4"');
 for(const f of [z.lo,z.hi])g+=dot(xx(f/1e6),yy(z.peak/Math.SQRT2),3,"var(--reference)","var(--scope)");
 svg.setAttribute("viewBox","0 0 "+w+" "+h);svg.innerHTML=g+dot(xx(s.drive),yy(z.g),4,b,"var(--scope)");
 svg.setAttribute("aria-label","Gain versus frequency. Half-power edges "+(z.lo/1e6).toFixed(3)+" and "+(z.hi/1e6).toFixed(3)+" MHz. Gain at "+s.drive+" MHz is "+z.g.toFixed(2)+" volts per volt.");
 const values=[["Center",(z.f0/1e6).toFixed(3)+" MHz"],["Bandwidth",Math.round(z.bw/1e3)+" kHz"],["Loaded Q",z.Q.toFixed(2)],["Peak gain",z.peak.toFixed(2)+" V/V"]];
 q(".tankResults").innerHTML=values.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join("");
 q(".toneInfo").textContent="At "+s.drive+" MHz, 10 mV peak at the gate gives "+(10*z.g).toFixed(1)+" mV peak at the drain. Total C = "+(s.cap+15)+" pF. Rₚ = "+(z.R/1000).toFixed(2)+" kΩ.";
 refreshStimulus();
}
const outline5=CURRICULUM.modules.map(m=>[m.id,m.title,m.lessons.map(l=>[l.id,l.title,l.description])]);
let mobileRail=false,manual17=false,usedAnalog17=false;
/** The number of a lesson as the reader sees it. Inside, the key is 5.7. */
const lessonNo=key=>key.replace(".","-");
const pickRow5=key=>{if(typeof key!=="string")return null;const [id,n]=key.split(".").map(Number),mod=outline5.find(v=>v[0]===id),row=mod?.[2].find(v=>v[0]===n);return row&&key===id+"."+n?{id,n,mod,row}:null};
const summaries5=outline5.flatMap(([id,mod,rows])=>rows.map(([n,t,d])=>["pick-"+id+"."+n,t,id+"-"+n+" · "+mod,d]));
const pub5=(id,n)=>'<a class="pub5" href="#module-'+id+'/lesson-'+n+'">Read lesson '+id+'-'+n+ico("link")+'</a>';
function sidebar5(){
 const el=q(".outline5"),wrap=q(".elayout");
 const present=!atHome&&["sample","lesson","scope","tuned","outline"].includes(state.page);
 const visible=mobileRail||manual17||(present&&!state.compact);
 wrap.classList.toggle("reader5",visible);el.hidden=!visible;
 host.classList.toggle("rail-off",present&&!visible);
 const mobile=q(".phoneLessons5");mobile.setAttribute("aria-expanded",visible&&mobileRail?"true":"false");
 const hit=state.page==="outline"?state.entry:"";
 const here=state.page==="tuned"?6:hit?pickRow5(hit).id:state.lastModule;
 const opener=btn("railphone",ico("learn")+(mobileRail?"Close lessons":"All lessons")+ico("next"),"mobileToggle5",'aria-expanded="'+mobileRail+'"');
 if(!visible){el.innerHTML="";return}
 const completed=AD.getProgress().lessons;
 const list=outline5.map(([id,title,rows])=>{
 const items=rows.map(([n,t])=>{
 const key=id+"."+n;
 return btn("pick-"+key,"<small>"+n+"</small><span>"+t+"</span>"+(completed["m"+id+"l"+n]===true?'<span class="done-index" aria-label="Complete">✓</span>':""),"child5",hit===key?'aria-current="page"':"")+(key==="6.3"||key==="21.2"||key==="21.17"||key==="28.1"?btn("tuned","<small>+</small><span>Single-tuned MOSFET <em>Lab</em></span>","child5",state.page==="tuned"?'aria-current="page"':""):"");
 }).join("");
 return '<details class="module5" '+(state.range17===3||moduleRange(id)===state.range17?"":"hidden ")+'name="modules5" data-mod="'+id+'" '+(id===here?"open":"")+'><summary><span>'+id+'</span><b>'+title+'</b>'+ico("next")+'</summary>'+items+'</details>';
 }).join("");
 el.innerHTML=opener+'<div class="syllabus5'+(mobileRail?' unfolded5':'')+'"><div class="railTitle5"><b>Lessons</b>'+btn("hiderail",ico("close"),"hide5",'aria-label="Hide lesson list"')+'</div><div class="railDesc5">The whole course: '+CURRICULUM.totalLessons+' lessons in '+CURRICULUM.totalModules+' modules</div><div class="range17" role="group" aria-label="Show modules">'+["1–10","11–20","21–"+CURRICULUM.totalModules,"All"].map((n,i)=>btn("ranges-"+i,n,"",'aria-label="Show '+n+' modules" aria-pressed="'+(state.range17===i)+'"')).join("")+'</div>'+list+'<h3 class="railLabs5">Labs</h3>'+btn("tuned","Tuned MOSFET amplifier"+ico("link"),"new5")+btn("scope","Oscilloscope"+ico("link"),"new5")+'</div>';
}

function panelActions5(cmd,arg){
 const s=state.scope;
 if(cmd==="tuned"){state.page="tuned";if(!s.rf){s.rf=1;resetScope(false)}}
 if(cmd==="scope"||cmd==="tunedbench"||cmd==="rcbench"){
 state.page="scope";s.source=10;
 if(cmd!=="scope"&&s.rf!==Number(cmd==="tunedbench")){s.rf=Number(cmd==="tunedbench");resetScope(false)}
 }
 if(cmd==="model5")s.kind=+arg;
 if(cmd==="feed5"&&+arg!==s.rf){s.rf=+arg;resetScope(false)}
 if(cmd==="scopeanswer")s.task=+arg;
 if(cmd==="tankanswer")s.quiz=+arg;
 if(cmd==="restore5"||cmd==="rezero"||cmd==="tunezero")resetScope(cmd!=="rezero");


 if(["pick","scope","tuned","tunedbench","rcbench","learn","lesson","field","lessonunit","study","repeat"].includes(cmd))mobileRail=false;
}
host.addEventListener("click",e=>{const item=e.target.closest("summary");if(item?.parentElement?.matches(".module5")){const section=item.parentElement;state.lastModule=section.open?0:+section.dataset.mod;persist()}});

function render(landing=false){
 atHome=landing;
 if(!atHome&&["path","outline"].includes(state.page)){
 const hash=routeKey(state);
 if(location.hash==="#"+hash)Router.handleRoute();else location.hash=hash;
 return;
 }
 const current=atHome?"":routeKey(state),changed=shown!==current||inReader();
 if(!atHome&&!routing&&changed&&state.page!=="goals"&&location.hash!=="#"+current)changeURL("push",state);
 shown=current;
 selectReader(false);
 if(changed||routing)window.scrollTo(0,0);
 document.title=atHome?"Home · EE Review":state.page==="goals"?"EE Review · Electrical engineering":label18(state)+" · EE Review";
 observer.disconnect();q(".elayout").hidden=false;
 chrome();sidebar5();
 if(atHome&&started18()){main.innerHTML=returningHome();return}
 if(atHome){main.innerHTML=welcome17();paint17();observer.observe(q("#signal17"));return}
 switch(state.page){
 case "goals":main.innerHTML=welcome17();paint17();observer.observe(q("#signal17"));break;
 case "fe":main.innerHTML=fe17();break;
 case "exams":main.innerHTML=examList();break;

 case "scope":main.innerHTML=scopePage();arrangeBench17();observer.observe(q(".bench17"));if(state.scope.kind)setupAnalog6();paint5();if(q("#trace5"))observer.observe(q("#trace5"));break;
 case "tuned":main.innerHTML=tunedPage();drawTank();observer.observe(q("#tank-curve5"));observer.observe(q("#tank-net5"));break;
 case "learn":main.innerHTML=home();break;
 case "sample":record(state.unit);main.innerHTML=sampleUnit();refreshExperiment(state.unit);if(q(".lab-graph"))observer.observe(q(".lab-graph"));break;
 case "family":main.innerHTML=familyPage();break;
 case "compare":main.innerHTML=gridCompare();break;
 case "lesson":record("rc");main.innerHTML=lesson();break;
 case "field":main.innerHTML=subjectPage();break;
 case "paths":main.innerHTML=pathsPage();break;
 case "role":main.innerHTML=rolePage();break;
 case "practice":main.innerHTML=practicePage();break;
 case "ref":main.innerHTML=reference();break;
 case "interviews":main.innerHTML=interviewsPage();break;
 case "projects":main.innerHTML=projectsPage();break;
 case "search":main.innerHTML=searchView();q(".efind input").value=routing?lastFind:lastFind="";findResults(lastFind);q(".efind input").focus({preventScroll:true});break;
 default:main.innerHTML=projectView(state.page==="prep");
 }
 if(state.page!=="goals")main.insertAdjacentHTML("beforeend",'<footer class="course-tools"><span>'+AppState.getOverallProgress()+'% of lessons complete</span><a href="#path">Learning path</a>'+btn("records","Learning data","elink")+'<a href="#">Home</a></footer>');
 main.querySelectorAll(".inline-lab>header,.einstHead,.path-section>.module-link,.lab-launch,.begin").forEach(el=>el.insertAdjacentHTML("afterbegin",texture));
 if(q("#eed-net")){redraw();observer.observe(q("#eed-net"));observer.observe(q("#eed-trace"))}
 // A topic that was opened at a module begins there. Back finds its old place afterwards, see returnToPlace().
 const head=state.page==="field"&&state.group&&(changed||routing)&&main.querySelector('[data-group="'+state.group+'"] h2');
 if(head){head.parentElement.scrollIntoView({block:"start"});head.focus({preventScroll:true})}
}
let lastPage="goals";
// Both ends of a jump have the same address, so the browser sends no hashchange.
window.addEventListener("popstate",()=>{if(!inReader()&&!atHome&&location.hash==="#"+shown&&history.state?.place&&history.state.place!==Router.place)Router.handleRoute()});
function navigate(a){
 if(a.startsWith("choose18-")){if(atHome)choose18(a.split("-")[1]);return}
 if((a==="resume"||a==="stay18")&&atHome){render();persist();return}
 if(atHome&&!started18()&&(areas18.some(v=>v[0]===a)||a==="enterlab"))goal18="";
 if(!goal18){goal18=option18(a)?.[0]||"learn";delete places18[goal18]}
 const to18=option18(a)?.[0]||({interviews:"jobs",projects:"jobs"})[a];
 if(to18&&to18!==goal18){places18[goal18]=place18(activity18());goal18=to18;delete places18[to18]}
 if(a==="menu"){menu=!menu;chrome();return}

 if(a==="key"){key=!key;q(".ekey").hidden=!key;q('[data-action="key"]').setAttribute("aria-expanded",key);persist();return}
 if(a.startsWith("jump-")){
 const top=a==="jump-top",spot=top?main:main.querySelector('[data-group="'+a.slice(5)+'"]'),head=spot.querySelector(top?"h1":"h2");
 // The jump gets its own entry in the history, so Back returns to the link.
 changeURL("push",state);
 head.tabIndex=-1;spot.scrollIntoView({block:"start"});head.focus({preventScroll:true});return
 }
 if(a==="search"&&state.page!=="search")lastPage=state.page==="goals"?"learn":state.page;
 menu=false;
 if(a==="enterlab"){Object.assign(state,{r:10,c:22,f:state.tryHz,mode:0});a="lesson"}
 const prior=state.page;
 const [cmd,arg]=a.split("-");
 if(cmd==="findpage"){findResults(q(".efind input").value,+arg);q("#eed-results button")?.focus();return}
 if(cmd==="tree5"&&inReader()){
 chrome();
 if(matchMedia("(max-width:980px)").matches)document.getElementById("menu-toggle").click();
 else document.getElementById("search-input").focus();
 return
 }
 if(["tree5","hiderail","railphone","ranges"].includes(cmd)){
 const small=host.clientWidth<=875;
 if(cmd==="ranges"){state.range17=+arg}
 else if(cmd==="hiderail"){if(!small)state.compact=true;mobileRail=false;manual17=false}
 else{mobileRail=small&&!mobileRail;manual17=!small;state.compact=false}
 chrome();sidebar5();
 if(cmd==="ranges")q(".range17 [aria-pressed=true]")?.focus({preventScroll:true});
 else if(cmd==="hiderail"||small&&!mobileRail)q(".phoneLessons5")?.focus({preventScroll:true});
 else q(".hide5")?.focus({preventScroll:true});
 persist();return
 }
 manual17=false;mobileRail=false;
 if(cmd==="exammap"&&Object.hasOwn(examTargets,arg)){state.page="exams";state.exam=arg}
 if(cmd==="fesel"&&feTopics17[+arg]){state.fid=+arg;state.page="fe";state.plan18=false}
 if(cmd==="feans"){if(state.fans[state.fid]!==-1)return;state.fans[state.fid]=+arg}
 if(cmd==="fetry")state.fans[state.fid]=-1;
 if(cmd==="pick"&&pickRow5(arg)){location.hash="module-"+arg.replace(".","/lesson-");return}
 if(cmd==="path"){location.hash="path";return}
 if(cmd==="records"){document.getElementById("learning-data-open").click();return}
 if(["scope","tuned","rcbench","tunedbench"].includes(cmd)&&state.range17!==3)state.range17=cmd==="scope"&&state.scope.source===24?2:0;
 if(cmd==="model5"&&+arg===1&&host.clientWidth<=694&&state.scope.analog.view===0&&!usedAnalog17){state.scope.analog.view=1;usedAnalog17=true}



 if(cmd==="save"){
 state.marked=state.marked.includes(arg)?state.marked.filter(m=>m!==arg):state.marked.concat(arg);
 chrome();const old=q(".etitle .ebutton");if(old){old.outerHTML=saved(arg);q(".etitle .ebutton").focus({preventScroll:true})}
 persist();return
 }
 if(Object.hasOwn(actions,a)||["search","paths","compare","sample","family"].includes(a)){state.page=a;if(a==="ref")state.topic="";if(a==="interviews")state.round=""}
 if(cmd==="aview"){state.scope.analog.view=+arg;view6();persist();return}
 if(cmd==="clock6"||cmd==="counter6"){turn6(state.scope.analog.part,cmd==="clock6"?1:-1);return}
 if(cmd==="analogreset"){switch6("areset");return}
 panelActions5(cmd,arg);
 if(a==="jobs")state.page="paths";
 if(cmd==="topic"){state.page="ref";state.topic=arg}
 if(cmd==="round"&&interviewSets.some(set=>set[0]===arg)){state.page="interviews";state.round=arg}
 if(cmd==="tab"){state.tab=+arg;answer=-1}
 if(cmd==="mode")state.mode=+arg;
 if(cmd==="axis"){Object.assign(state,{axis:+arg,family:arg==="1"?"flight":arg==="0"?"silicon":"",filter:"",page:"paths"})}
 if(cmd==="dial"){Object.assign(state,{family:arg,filter:"",page:"paths"})}
 if(cmd==="route"&&state.page==="paths"&&!state.family&&state.axis!==2)state.family=state.axis?"flight":"silicon";
 if(cmd==="family"){Object.assign(state,{axis:industries[arg]?1:0,family:arg,filter:"",page:"family"})}
 if(cmd==="familyback"){if(!state.family)state.family=state.axis?"flight":"silicon";state.page="family"}
 if(cmd==="entire"){if(!state.family)state.family=state.axis?"flight":"silicon";state.filter="";state.page="family"}
 if(["open","route","role","related","case","project","task","question"].includes(cmd)){
 const id=["related","case","project"].includes(cmd)?"t"+arg:arg;
 const r=roleFor(id);if(!r)return;
 if(cmd==="open"||!included(r,state.family)||!included(r,state.filter)){state.family="";state.filter=""}
 if(cmd==="open"&&prior==="compare")state.family="grid";
 state.chosen=id;
 state.page=["project","task"].includes(cmd)?"work":["case","question"].includes(cmd)?"prep":"role";
 }
 if(["study","lessonunit","repeat","lesson","labs","basics","ac"].includes(cmd)||a==="load-bode"){
 const r=cmd==="study"?roleFor(arg):null;
 const k=r?r.unit:cmd==="basics"?"dc":cmd==="ac"?"ac":cmd==="lessonunit"||cmd==="repeat"?arg:"rc";
 const direct=cmd==="repeat";
 Object.assign(state,{from:r?r.id:"",returnPractice:direct,unit:k,unitTab:direct?2:0,tab:direct?4:0,page:k==="rc"?"lesson":"sample"});
 if(a==="load-bode")state.mode=2;
 if(cmd==="labs")state.mode=0;
 }
 if(cmd==="studyview")state.unitTab=+arg;
 if(["predict","reason","trial","restart","resetcase","finish"].includes(cmd)){
 const k=state.unit,d=record(k),u=getUnit(k);
 if(cmd==="predict")d.p=+arg;
 if(cmd==="trial"){d.trial=+arg;d.seen|=1<<d.trial}
 if(cmd==="reason"){if(k!=="rc"&&state.unitTab===0&&+arg===u[14])state.unitTab=2;d.a=+arg;if(d.a===u[14]&&!state.done.includes(k))state.done.push(k)}
 if(cmd==="restart"){state.progress[k]=starter(k);state.done=state.done.filter(i=>i!==k)}
 if(cmd==="resetcase"){d.x=starter(k).x;d.y=starter(k).y;d.a=-1}
 if(cmd==="finish"){state.tab=0;state.unitTab=0}
 }
 if(cmd==="answer")answer=+arg;
 if(cmd==="browse")state.byModule=+arg;
 if(cmd==="field"){state.page="field";state.field=+arg;state.group=0;state.review=""}
 if(cmd==="module"){state.page="field";state.field=homeOf(+arg);state.group=+arg;state.review=""}
 if(cmd==="review"){const r=roleFor(arg);state.page="field";state.field=pathSubject(r);state.group=0;state.review=r.id}

 if(a==="load-example"||a==="double"||a==="reset"){
 Object.assign(state,{r:10,c:22,f:1000});
 if(a!=="reset"){
 state.tab=4;state.mode=0;
 const d=record("rc");d.trial=a==="double"?1:0;d.seen|=1<<d.trial;
 }
 }
 render();
 const visible17=s=>[...host.querySelectorAll(s)].find(n=>n.getClientRects().length&&n.getBoundingClientRect().height>0);
 if(state.page!=="search"&&cmd!=="module"){
 let target=prior===state.page?visible17('.emain [data-action="'+a+'"]'):null;
 if(cmd==="fesel")target=visible17('.topic17[aria-current="true"],#feJump17');
 if(cmd==="fetry")target=visible17('.ans17');
 if(!target)target=visible17(".emain button:not([disabled]), .emain select, .emain summary, .emain input");
 target?.focus({preventScroll:true});
 }
 persist();
}
host.addEventListener("pointermove",e=>{
 if(e.pointerType==="touch"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const plate=e.target.closest(".plate");if(!plate)return;
 const bounds=plate.getBoundingClientRect();plate.style.setProperty("--mx",(100*(e.clientX-bounds.left)/bounds.width)+"%");plate.style.setProperty("--my",(100*(e.clientY-bounds.top)/bounds.height)+"%");
});
host.addEventListener("click",e=>{
 const b=e.target.closest("button[data-action]");if(!b)return;
 if(Panel7.OWN.test(b.dataset.action))return;
 // The menu always leads to the top of a page, even when that page is already open.
 const top=b.closest(".enav");
 navigate(b.dataset.action);if(top)window.scrollTo(0,0);
});
document.addEventListener("keydown",e=>{
 if(e.key==="/"&&!e.target.closest("input,select,textarea,[contenteditable],dialog")&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();navigate("search")}
 if(e.key==="Escape"&&!document.querySelector("dialog[open]")){if(menu)navigate("menu");else if(mobileRail||manual17)navigate("hiderail");else if(state.page==="search"){state.page=lastPage;render();persist()}}
});
host.addEventListener("input",e=>{
 const el=e.target;
 if(el.closest("form[data-exercise]")){el.form.querySelector("output").textContent="";return}
 if(el.dataset.feControl){adjustCase(el);return}
 if(el.type==="search"){findResults(lastFind=el.value);return}
 if(el.id==="sweep17"){state.tryHz=el.valueAsNumber;paint17();return}
 if(el.dataset.stim){
 const k=el.dataset.stim;
 if(state.page==="tuned"||state.scope.rf)state.scope[k]=el.valueAsNumber;
 else state[k]=el.valueAsNumber;
 run7.msg=run7.last="";paint5();drawTank();return
 }
 if(el.dataset.knob){const d=record(state.unit);d[el.dataset.knob]=el.valueAsNumber;refreshExperiment(state.unit);return}
 if(el.dataset.set){state[el.dataset.set]=el.valueAsNumber;redraw()}
});
host.addEventListener("toggle",e=>{
 const el=e.target;
 if(el.isConnected&&el.matches("details.fe-case")&&state.page==="fe"){
 const next=el.open?Number(el.dataset.case):-1;
 if(state.caseOpen!==next){state.caseOpen=next;persist()}
 return
 }
 if(!el.isConnected||!el.matches("details.sessions17")||state.page!=="fe"||state.plan18===el.open)return;
 state.plan18=el.open;persist()
},true);
host.addEventListener("change",e=>{
 const el=e.target;
 if(el.dataset.set||el.dataset.knob||el.dataset.stim||el.id==="sweep17")persist();
 if(el.id==="coverage24"){filterExam(el.value);return}
 if(el.dataset.feControl){adjustCase(el);persist();return}
 if(el.id==="pace17"){
 state.plan18=true;state.pace=Number(el.value);q(".sessions17").outerHTML=sessions17();q(".sessions17").open=true;q("#pace17").focus({preventScroll:true});persist();return
 }
 if(el.id==="feJump17"){navigate("fesel-"+el.value);q("#feJump17").focus({preventScroll:true});return}
 if(el.id==="knobList6"){state.scope.analog.part=el.value;drawAnalog6();persist();return}
 if(el.id==="allkeys6"){if(el.value)switch6(el.value);el.value="";return}
 if(el.id==="directory4"){navigate("dial-"+el.value);q("#directory4").focus({preventScroll:true});return}
 if(el.id==="cross-scope"){if(!state.family)state.family=state.axis?"flight":"silicon";state.filter=el.value;render();persist();q("#cross-scope").focus({preventScroll:true});return}
 if(el.id==="round-topic26"){
  q("#round-list26").innerHTML=roundList26(el.value);
  return;
 }
 if(el.matches(".path-picker select")){navigate(el.value);q('.path-picker select[aria-label="Switch career path"]')?.focus({preventScroll:true})}
});
})();
