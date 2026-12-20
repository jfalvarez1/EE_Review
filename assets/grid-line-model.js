/* Shared numerical model for the overhead-line lessons in Module 27 (lessons
   02, 15, 16, 17 and 18). Every function is pure, so tools/test-grid-lines.js
   can check it against independent calculations.

   Assumptions, stated once here and again in each lesson that uses them:
   - Balanced, fully transposed three-phase lines at 60 Hz. The ground return
     and the shield wires are left out.
   - Steady state only. A conductor takes minutes to heat, so a short overload
     is kinder than these figures say.
   - Level spans, with the parabola in place of the catenary.
   - US units for lengths and loads (ft, mi, lb, psi), degrees Celsius for
     temperature. The heat balance works in SI inside its own function. */
(function (root) {
    'use strict';
    const need = (ok, what) => { if (!ok) throw new RangeError(what); };
    const FT = 0.3048, MILE_FT = 5280;

    // ---------- Conductors ----------
    /* Manufacturer's ACSR table (Prysmian/General Cable TransPowr, US): AC
       resistance at 60 Hz is printed in ohm/kft at 25 and 75 degC; x 5.28 gives
       ohm/mi. diameter in inches. */
    const CONDUCTORS = {
        partridge: { name: 'Partridge', kcmil: 266.8, diameter: 0.642, r25: 0.0647 * 5.28, r75: 0.0774 * 5.28 },
        hawk:      { name: 'Hawk',      kcmil: 477,   diameter: 0.858, r25: 0.0363 * 5.28, r75: 0.0434 * 5.28 },
        drake:     { name: 'Drake',     kcmil: 795,   diameter: 1.108, r25: 0.0219 * 5.28, r75: 0.0262 * 5.28 },
        cardinal:  { name: 'Cardinal',  kcmil: 954,   diameter: 1.196, r25: 0.0187 * 5.28, r75: 0.0230 * 5.28 },
        bluejay:   { name: 'Bluejay',   kcmil: 1113,  diameter: 1.259, r25: 0.0164 * 5.28, r75: 0.0200 * 5.28 },
        bittern:   { name: 'Bittern',   kcmil: 1272,  diameter: 1.345, r25: 0.0145 * 5.28, r75: 0.0176 * 5.28 }
    };
    /* The worked reference conductor. gmr in ft, weight in lb/ft, strength in
       lb, area in sq in. modulus (psi) and expansion (per degC) are
       representative composite values for 26/7 ACSR, not data-sheet values:
       they follow from aluminium at 8.6e6 psi and 23e-6, and steel strand at
       27.5e6 psi and 11.5e-6, weighted by area. A real design uses the
       manufacturer's stress-strain chart. */
    Object.assign(CONDUCTORS.drake, {
        gmr: 0.0375, radius: 1.108 / 24, weight: 1.094, strength: 31500,
        area: 0.7264, modulus: 11.2e6, expansion: 19e-6
    });

    /* Resistance in ohm/mi: the straight line through the two tabulated points.
       The same line is used above 75 degC, where it reads very slightly low. */
    const resistance = (c, temp) => c.r25 + (c.r75 - c.r25) * (temp - 25) / 50;

    // ---------- Line constants ----------
    /* X = 4 pi f x 1e-7 ln(GMD/GMR) and B = 2 pi f x 2 pi e0 / ln(GMD/r), both
       put into log10 and per mile at 60 Hz. */
    const X_CONST = 0.2794, B_CONST = 14.66e-6;
    /* Spacing between neighbouring sub-conductors in ft: 18 in up to four. Six
       are put 15 in apart, which is an assumption: with 45 ft between phases it
       gives a surge impedance loading of about 2,390 MW, against the 2,380 MW
       that AEP publishes for its six-conductor 765 kV line. */
    const subSpacing = n => n >= 6 ? 1.25 : 1.5;

    /* Equivalent radius of n equal sub-conductors on a circle, d apart (d is
       between neighbours). r is the GMR for reactance, or the outside radius
       for susceptance. n = 2, 3 and 4 give sqrt(rd), cbrt(rd^2) and
       1.09 (rd^3)^(1/4). */
    function bundleRadius(n, r, d = subSpacing(n)) {
        need(n >= 1 && r > 0 && d > 0, 'Bundle count, radius and spacing must be positive');
        if (n === 1) return r;
        const circle = d / (2 * Math.sin(Math.PI / n));
        return Math.pow(n * r * Math.pow(circle, n - 1), 1 / n);
    }
    /* Flat and vertical are the same geometry, rotated. */
    const gmd = (config, spacing) => config === 'delta' ? spacing : Math.cbrt(spacing * spacing * 2 * spacing);

    /* Per-mile constants of one circuit. temp sets the resistance. */
    function lineConstants({ conductor = CONDUCTORS.drake, config = 'flat', spacing, n = 1, temp = 50 }) {
        const D = gmd(config, spacing);
        const gmrB = bundleRadius(n, conductor.gmr), radB = bundleRadius(n, conductor.radius);
        need(D > radB, 'Phases must be further apart than the bundle radius');
        const x = X_CONST * Math.log10(D / gmrB), b = B_CONST / Math.log10(D / radB);
        return { gmd: D, gmrBundle: gmrB, radiusBundle: radB, x, b, r: resistance(conductor, temp) / n, zc: Math.sqrt(x / b) };
    }
    const sil = (kv, zc) => kv * kv / zc;                     // MW
    const charging = (kv, b, miles) => kv * kv * b * miles;   // MVAr for one circuit

    /* Phase constant of a line whose waves travel at the speed of light:
       2 pi 60 / 186,282 rad per mile. Real overhead lines come within about 2%. */
    const BETA = 2 * Math.PI * 60 / 186282;
    /* Charging when only Zc is known: B = beta / Zc, so Q = SIL x beta x length. */
    const chargingFromZc = (kv, zc, miles) => sil(kv, zc) * BETA * miles;

    // ---------- Loadability ----------
    /* Steady-state limits of a lossless line, in multiples of SIL, with both
       ends held: 5% voltage drop and 35 degrees across the line. */
    const stabilityLimit = (miles, vr = 0.95, deg = 35) =>
        vr * Math.sin(deg * Math.PI / 180) / Math.sin(BETA * miles);

    /* Planning curve in multiples of SIL. Up to 300 miles it runs through the
       usual rounded St. Clair readings: thermal at 50 miles, voltage drop to
       about 200, stability beyond. 1.0 at 300 miles is AEP's published planning
       point. Past 300 miles the same stability criteria are kept, so the limit
       falls as 1/sin(beta x length) from that point. */
    const CURVE = [[50, 3.0], [100, 2.0], [150, 1.6], [200, 1.3], [250, 1.15], [300, 1.0]];
    function loadability(miles) {
        need(miles > 0, 'Length must be positive');
        if (miles <= 50) return 3.0;
        if (miles > 300) return Math.sin(BETA * 300) / Math.sin(BETA * miles);
        for (let i = 1; i < CURVE.length; i++) {
            const [x0, y0] = CURVE[i - 1], [x1, y1] = CURVE[i];
            if (miles <= x1) return y0 + (y1 - y0) * (miles - x0) / (x1 - x0);
        }
        return 1.0;
    }
    const bindingLimit = miles => miles <= 50 ? 'thermal' : miles <= 200 ? 'voltage drop' : 'stability';

    /* Reactive power (MVAr) the receiving end must inject so the voltage there
       is vr when the sending end is held at vs, both per unit. Nominal-pi
       circuit: mw and mvar are the load, r, x and b are totals for the line.
       Vs^2 = (v + (rP + xQ)/v)^2 + ((xP - rQ)/v)^2 is a quadratic in Q, the
       reactive power arriving through the series impedance; the larger root is
       the normal, low-current one. Half the charging sits at this end. */
    function receivingSupport({ kv, mw, mvar, r, x, b, vs = 1, vr = 0.95 }) {
        const v2 = (vr * kv) ** 2, a = (r * r + x * x) / v2;
        const c = v2 + 2 * r * mw + a * mw * mw - (vs * kv) ** 2, root2 = x * x - a * c;
        need(root2 >= 0, 'The line cannot deliver this much power at any reactive support');
        return mvar - b * v2 / 2 - (Math.sqrt(root2) - x) / a;
    }

    // ---------- Ampacity: IEEE 738 steady-state heat balance ----------
    /* I^2 R + sun = convection + radiation, per metre of conductor.
       Defaults follow the rating note in the manufacturer's table: wind square
       to the conductor, sea level, emissivity and absorptivity 0.5, full sun.
       Full sun is taken as a round 1,000 W/m^2. With these the function gives
       the table's own 25 degC ratings within 1%. wind is in ft/s. */
    const SUN = 1000;
    function heatLoss(c, { temp, ambient, wind, emissivity = 0.5 }) {
        const D = c.diameter * 0.0254, rise = temp - ambient, film = (temp + ambient) / 2;
        const k = 2.424e-2 + 7.477e-5 * film - 4.407e-9 * film * film;         // air conductivity, W/(m K)
        const rho = 1.293 / (1 + 0.00367 * film);                             // air density at sea level, kg/m^3
        const mu = 1.458e-6 * Math.pow(film + 273, 1.5) / (film + 383.4);      // air viscosity, kg/(m s)
        const Re = D * rho * wind * FT / mu;
        // The standard takes the largest of low-wind, high-wind and natural convection.
        const forced = Math.max(1.01 + 1.35 * Math.pow(Re, 0.52), 0.754 * Math.pow(Re, 0.6)) * k * rise;
        const natural = 3.645 * Math.sqrt(rho) * Math.pow(D, 0.75) * Math.pow(Math.max(0, rise), 1.25);
        const radiated = 17.8 * D * emissivity * (Math.pow((temp + 273) / 100, 4) - Math.pow((ambient + 273) / 100, 4));
        return { convection: Math.max(wind > 0 ? forced : 0, natural), radiated };
    }
    /* Amps for one conductor (a bundle of n carries n times this). */
    function ampacity(c, { temp = 75, ambient = 40, wind = 2, emissivity = 0.5, absorptivity = 0.5, sun = SUN } = {}) {
        need(temp > ambient, 'The conductor limit must be above ambient');
        const q = heatLoss(c, { temp, ambient, wind, emissivity });
        const net = q.convection + q.radiated - absorptivity * sun * c.diameter * 0.0254;
        return net > 0 ? Math.sqrt(net / (resistance(c, temp) / (MILE_FT * FT))) : 0;
    }
    /* Temperature at which a conductor settles when it carries amps. */
    function conductorTemperature(c, amps, weather = {}) {
        const ambient = weather.ambient === undefined ? 40 : weather.ambient;
        let lo = ambient + 0.01, hi = ambient + 400;
        need(ampacity(c, { ...weather, temp: hi }) > amps, 'Current is far above any usable rating');
        for (let i = 0; i < 60; i++) { const t = (lo + hi) / 2; if (ampacity(c, { ...weather, temp: t }) < amps) lo = t; else hi = t; }
        return (lo + hi) / 2;
    }

    // ---------- Sag and tension ----------
    /* Load on a conductor in lb/ft. ice: radial inches at 57 lb/ft^3. wind:
       lb/ft^2 on the iced diameter. extra: the constant the NESC district loads
       add to the resultant (0.30 lb/ft in the Heavy district). */
    function conductorLoad(c, { ice = 0, wind = 0, extra = 0 } = {}) {
        const bare = c.diameter / 12, iced = (c.diameter + 2 * ice) / 12;
        const vertical = c.weight + 57 * Math.PI * (iced * iced - bare * bare) / 4;
        return Math.hypot(vertical, wind * iced) + extra;
    }
    /* NESC Heavy district: 0.5 in ice, 4 lb/ft^2 wind, 0 degF. */
    const NESC_HEAVY = { ice: 0.5, wind: 4, extra: 0.30, temp: -17.8 };

    const sag = (w, span, tension) => w * span * span / (8 * tension);
    /* Change-of-state equation for one ruling span. The conductor's unstretched
       length is fixed, so its length at any two states differs only by elastic
       stretch and thermal expansion:
         T2 - EA w2^2 L^2 / (24 T2^2) = T1 - EA w1^2 L^2 / (24 T1^2) - EA a (t2 - t1)
       with T1 at the reference state (from) and T2 wanted (to). One modulus is
       used throughout, so creep and the softer first loading are left out. */
    function tension(c, span, from, to) {
        const EA = c.modulus * c.area, bend = w => EA * w * w * span * span / 24;
        const right = from.tension - bend(from.load) / from.tension ** 2 - EA * c.expansion * (to.temp - from.temp);
        let lo = 1, hi = 10 * c.strength;                     // the left side rises with T2
        for (let i = 0; i < 80; i++) { const T = (lo + hi) / 2; if (T - bend(to.load) / (T * T) < right) lo = T; else hi = T; }
        return (lo + hi) / 2;
    }

    // ---------- Vertical clearance ----------
    /* Electrical adder in feet: 0.4 in for each kV above 22 kV, on the
       LINE-TO-GROUND voltage at the maximum operating voltage, taken as 5% over
       nominal (USDA RUS Bulletin 1724E-200, Table 4-1 and section 4.4.5, which
       restates the 2007 NESC). */
    const groundKv = kv => 1.05 * kv / Math.sqrt(3);
    const clearanceAdder = kv => 0.4 * Math.max(0, groundKv(kv) - 22) / 12;
    const clearance = (base, kv) => base + clearanceAdder(kv);

    const api = {
        CONDUCTORS, subSpacing, BETA, SUN, NESC_HEAVY, resistance, bundleRadius, gmd, lineConstants, sil, charging,
        chargingFromZc, loadability, stabilityLimit, bindingLimit, receivingSupport, ampacity, conductorTemperature,
        conductorLoad, sag, tension, groundKv, clearanceAdder, clearance
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.GridLine = api;
})(typeof window !== 'undefined' ? window : globalThis);
