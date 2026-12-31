/**
 * Curriculum Data - Analog Design Refresher Course
 * 39 Modules, 597 Lessons, in teaching order, except module 33, which comes first.
 * Counts are derived at runtime from this array (CURRICULUM.totalModules /
 * CURRICULUM.totalLessons) - keep one entry here per lessons/module-NN/lesson-NN.html
 * file or the lesson will exist on disk but never appear in the sidebar.
 */

const CURRICULUM = {
    modules: [
        // ========== MODULE 1: Op-Amp Fundamentals ==========
        {
            id: 1,
            title: 'Op-Amp Fundamentals',
            description: 'Golden rules, basic configurations, real-world limitations',
            lessons: [
                {
                    id: 1,
                    title: 'The Ideal Amplifier',
                    description: 'Gain, Zin, Zout, and why there are exactly four kinds of amplifier',
                    topics: ['Four amplifier types', 'Source loading derivation', 'Zin/Rs error rule', 'Real input stages: LM358 to LMP7721']
                },
                {
                    id: 2,
                    title: 'Golden Rules and Basic Configurations',
                    description: 'Inverting, non-inverting, buffer, summing, difference',
                    topics: ['Rule I: Inputs draw no current', 'Rule II: V+ = V- with feedback', 'Gain formulas', 'Input/output impedance']
                },
                {
                    id: 3,
                    title: 'Integrator and Differentiator',
                    description: 'Time-domain processing with op-amps',
                    topics: ['Integrator: Vout = -(1/RC)∫Vin dt', 'DC drift prevention', 'Differentiator stability', 'Practical limits']
                },
                {
                    id: 4,
                    title: 'Bandwidth and Slew Rate',
                    description: 'GBW product, slew rate limiting, Bode plots',
                    topics: ['BW = GBW/Gain', 'Slew-limited response', 'Phase margin', 'Compensation']
                },
                {
                    id: 5,
                    title: 'DC Errors (Vos, Ib, Ios)',
                    description: 'Offset voltage, bias current, temperature effects',
                    topics: ['BJT vs JFET vs CMOS inputs', 'Error budget calculation', 'Bias current compensation', 'Tempco']
                },
                {
                    id: 6,
                    title: 'Power Supply Rejection Ratio (PSRR)',
                    description: 'Immunity to supply noise and ripple',
                    topics: ['PSRR definition', 'Frequency dependence', 'Design implications', 'Bypassing strategies']
                },
                {
                    id: 7,
                    title: 'Reading an Op-Amp Datasheet',
                    description: 'Every error term located on a real datasheet, and assembled into one number',
                    topics: ['Typ is not a specification; a blank max is a refusal to guarantee', 'Test conditions are part of the number', 'Ib doubles every 10 degC on FET inputs', 'CMRR and PSRR fall 20 dB/decade above the first pole', 'The error budget: worst case vs RSS', 'The rail-to-rail input handover step', 'Absolute maximum is survival, not operation']
                },
                {
                    id: 8,
                    title: 'Op-Amp Stability and Compensation',
                    description: 'Phase margin, dominant pole, and compensation',
                    topics: ['Loop gain analysis', 'Phase margin requirements', 'Compensation techniques', 'Capacitive loads']
                },
                {
                    id: 9,
                    title: 'Op-Amp Input Bias Current Compensation',
                    description: 'Matching resistors and compensation techniques',
                    topics: ['Bias current effects', 'Matching technique', 'FET vs BJT inputs', 'Error analysis']
                },
                {
                    id: 10,
                    title: 'Op-Amp Output Stage and Current Drive',
                    description: 'Output current capability and drive limitations',
                    topics: ['Output swing limits', 'Current limiting', 'Short-circuit protection', 'Boosting output current']
                },
                {
                    id: 11,
                    title: 'Fully Differential Amplifiers',
                    description: 'Differential I/O for ADC drivers and noise rejection',
                    topics: ['FDA architecture', 'Common-mode output', 'ADC driver design', 'Noise advantages']
                },
                {
                    id: 12,
                    title: 'Precision Rectifiers',
                    description: 'Ideal diode function with op-amps',
                    topics: ['Half-wave rectifier', 'Full-wave rectifier', 'Absolute value circuit', 'Recovery time']
                },
                {
                    id: 13,
                    title: 'Voltage References with Op-Amps',
                    description: 'Building stable voltage references',
                    topics: ['Reference buffering', 'Precision dividers', 'Temperature compensation', 'Noise filtering']
                },
                {
                    id: 14,
                    title: 'Composite Amplifiers',
                    description: 'Combining op-amps for improved performance',
                    topics: ['Gain × bandwidth extension', 'Precision composites', 'High-speed composites', 'Stability concerns']
                },
                {
                    id: 15,
                    title: 'Current Feedback Amplifiers (CFAs)',
                    description: 'Transimpedance-based amplifiers for high speed',
                    topics: ['CFA architecture', 'Gain-independent bandwidth', 'Feedback resistor selection', 'When to use CFAs']
                },
                {
                    id: 16,
                    title: 'Industry Op-Amp Selection Guide',
                    description: 'Choosing the right op-amp for your application',
                    topics: ['General purpose', 'Precision', 'High-speed', 'Low-power']
                },
                {
                    // Last in the module on purpose: it is a review of everything
                    // above it, in the form the material actually gets asked.
                    id: 17,
                    title: 'Interview Prep — Op-Amps',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['Derive from the golden rules', 'Trace a strange circuit', 'Noise gain', 'The standard traps']
                },
                {
                    id: 18,
                    title: 'Why does an LM358 single-supply op amp clip early and distort at zero crossing?',
                    description: 'Trace the LM358 Class-B Darlington and PNP output stage, size a pull-down resistor for Class-A operation, and avoid negative-input phase reversal',
                    topics: ['LM358 crossover distortion', '40 µA current sink knee', 'Output pull-down sizing', 'Input phase reversal']
                }
            ]
        },
        // ========== MODULE 2: Advanced Applications ==========
        {
            id: 2,
            title: 'Advanced Applications',
            description: 'Active filters, TIA, instrumentation amplifiers, noise',
            lessons: [
                {
                    id: 1,
                    title: 'Transimpedance Amplifiers (TIA)',
                    description: 'Photodiode interface design, stability and noise',
                    topics: ['Gain = Rf', 'Stability with Cpd', 'Compensation capacitor sizing', 'Noise gain peaking']
                },
                {
                    id: 2,
                    title: 'Instrumentation Amplifiers',
                    description: 'Three op-amp topology, CMRR, bridge sensors',
                    topics: ['G = 1 + 2R/Rgain', 'High input impedance', 'Common-mode rejection', 'Bridge sensor interface']
                },
                {
                    id: 3,
                    title: 'Active Filters',
                    description: 'Butterworth, Chebyshev, Bessel responses',
                    topics: ['Filter type selection', 'Sallen-Key topology', 'Step response', '2nd-order Butterworth values']
                },
                {
                    id: 4,
                    title: 'Comparators and Schmitt Triggers',
                    description: 'Hysteresis design, and why an op-amp is a poor comparator',
                    topics: ['Hysteresis thresholds', 'Noise immunity', 'Open-collector vs push-pull', 'Propagation delay']
                },
                {
                    id: 5,
                    title: 'Precision Peak Detectors',
                    description: 'Op-amp based peak detection for audio and RF',
                    topics: ['Diode drop elimination', 'Hold capacitor sizing', 'Decay time constant', 'Reset mechanisms']
                },
                {
                    id: 6,
                    title: 'Logarithmic and Exponential Amplifiers',
                    description: 'Log/antilog circuits for compression and computation',
                    topics: ['BJT log conformity', 'Temperature compensation', 'Dynamic range compression', 'Multiplier applications']
                },
                {
                    id: 7,
                    title: 'Gyrator Circuits (Simulated Inductors)',
                    description: 'Op-amp circuits that simulate inductance',
                    topics: ['L = R²C equivalence', 'Active filter applications', 'Audio equalizer use', 'Frequency response']
                },
                {
                    id: 8,
                    title: 'Sample and Hold Circuits',
                    description: 'Track/hold for ADC front-ends',
                    topics: ['Acquisition time', 'Droop rate', 'Aperture jitter', 'Charge injection']
                },
                {
                    id: 9,
                    title: 'Voltage-to-Current Converters',
                    description: 'V-to-I for 4-20 mA loops and LED drivers',
                    topics: ['Grounded vs floating load', 'Transconductance', 'Current loop immunity', 'Howland current source']
                },
                {
                    id: 10,
                    title: 'Window Comparators',
                    description: 'Dual-threshold detection circuits',
                    topics: ['In-window/out-of-window logic', 'Hysteresis options', 'Fault monitoring', 'Production testing']
                },
                {
                    id: 11,
                    title: 'Analog Oscillators',
                    description: 'RC and LC oscillator design principles',
                    topics: ['Barkhausen criterion', 'Wien bridge', 'AGC for amplitude', 'Phase noise']
                },
                {
                    id: 12,
                    title: 'Phase-Locked Loops (PLL) Fundamentals',
                    description: 'PLL basics for frequency synthesis',
                    topics: ['Phase detector', 'Loop filter', 'VCO', 'Lock acquisition']
                },
                {
                    id: 13,
                    title: 'Analog Multipliers and Modulators',
                    description: 'Gilbert cell and translinear circuits',
                    topics: ['Four-quadrant multiplication', 'Gilbert cell', 'Frequency mixing', 'Power measurement']
                },
                {
                    id: 14,
                    title: 'Industry Advanced Applications Selection Guide',
                    description: 'Choosing the right topology for applications',
                    topics: ['Requirements analysis', 'IC selection criteria', 'Trade-off evaluation', 'Design validation']
                },
                {
                    id: 15,
                    title: 'Interview Prep — Filters, TIAs, Instrumentation and Noise',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['4 nV/rtHz per kohm', 'Q as positive feedback', 'Why an INA beats a difference amp', 'kT/C and where R cancels']
                },
                {
                    id: 16,
                    title: 'Noise: the Floor You Cannot Design Below',
                    description: 'Where noise comes from, which term dominates, and what to change',
                    topics: ['4 nV/rtHz per kohm', 'Ropt = en/in', 'Noise gain is not signal gain', 'ENBW = 1.57 x f3dB']
                }
            ]
        },
        // ========== MODULE 3: Feedback Theory & Stability ==========
        {
            id: 3,
            title: 'Feedback Theory & Stability',
            description: 'Rigorous treatment of feedback systems, from loop gain to compensation',
            lessons: [
                {
                    id: 1,
                    title: 'Feedback Fundamentals',
                    description: 'Open/closed loop gain, desensitization, loop gain',
                    topics: ['A/(1+Aβ) derivation', 'Sensitivity analysis', 'Gain-bandwidth product', 'Four effects of feedback']
                },
                {
                    id: 2,
                    title: 'Feedback Topologies',
                    description: 'Series-shunt, shunt-series, series-series, shunt-shunt',
                    topics: ['Input/output impedance effects', 'Topology identification', 'Loading effects', 'Practical examples']
                },
                {
                    id: 3,
                    title: 'Poles, Zeros and Bode Plots by Hand',
                    description: 'Building the plot stability analysis is read from, in under a minute and without a simulator',
                    topics: ['Time-constant form, and why root form cannot be sketched', 'The three primitives, added in dB and degrees', 'Sketch errors: 3.01 dB, 0.97 dB, 0.04 dB', 'Phase is two decades wide - the pole you cannot see', 'RHP zero: magnitude of a zero, phase of a pole', 'Crossover by counting decades', 'Reading a measured plot back into components']
                },
                {
                    id: 4,
                    title: 'Stability Analysis',
                    description: 'Bode plots, phase margin, gain margin',
                    topics: ['Barkhausen criterion', 'Phase/gain margin', 'Pole/zero effects', 'Capacitive load stability']
                },
                {
                    id: 5,
                    title: 'Compensation Techniques',
                    description: 'Dominant pole, Miller, lead-lag compensation',
                    topics: ['Pole splitting', 'Miller capacitor sizing', 'Lead compensation', 'Nested Miller']
                },
                {
                    id: 6,
                    title: 'Two-Stage Amplifier Compensation',
                    description: 'Miller compensation for multi-stage op-amps',
                    topics: ['741-style analysis', 'GBW vs CC tradeoff', 'Right-half-plane zero', 'Nulling resistor']
                },
                {
                    id: 7,
                    title: 'Stability with Reactive Loads',
                    description: 'Capacitive and inductive load handling',
                    topics: ['Isolation resistor', 'In-loop compensation', 'Snubber networks', 'Cable driving']
                },
                {
                    id: 8,
                    title: 'Power Supply Loop Stability',
                    description: 'Type I, II, III compensators for switching converters',
                    topics: ['Voltage-mode vs current-mode', 'Compensator design procedure', 'Optocoupler phase shift', 'Loop gain measurement']
                },
                {
                    id: 9,
                    title: 'Nyquist Stability Criterion',
                    description: 'Advanced stability analysis using Nyquist plots',
                    topics: ['Encirclement count', 'Conditionally stable systems', 'Right-half-plane poles', 'Gain/phase margin from Nyquist']
                },
                {
                    id: 10,
                    title: 'Root Locus Analysis',
                    description: 'Tracking poles as loop gain varies',
                    topics: ['Root locus rules', 'Breakaway points', 'Dominant pole design', 'Lead-lag placement']
                },
                {
                    id: 11,
                    title: 'Feedback Design Case Studies',
                    description: 'Complete worked examples, from a precision amplifier to a power supply compensator',
                    topics: ['Precision amplifier', 'High-speed buffer', 'Transimpedance amplifier', 'Power supply compensator']
                },
                {
                    id: 12,
                    title: 'Interview Prep — Feedback and Stability',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['Bode plot by hand', 'Why unity gain is the worst case', 'RHP zeros', 'Conditional stability']
                },
                {
                    id: 13,
                    title: 'Digital control: when the loop only looks now and then',
                    description: 'Find the slowest sampling a loop survives, and what the delay costs in phase margin',
                    topics: ['Sampling delay', 'Difference equations', 'Unit circle', 'Integrator windup']
                },
                {
                    id: 14,
                    title: 'How do you cancel a disturbance before the loop sees it?',
                    description: 'Put a second path beside a feedback loop and find the gain of any diagram from its paths and loops',
                    topics: ['Feedforward', 'Signal-flow graph', 'Mason’s rule', 'Loops that touch']
                },
                {
                    id: 15,
                    title: 'Why does the loop stop short of the target?',
                    description: 'Find the error that a proportional loop leaves, remove it with an integral part and see what a derivative part costs',
                    topics: ['PID control', 'Steady-state error', 'Integral time', 'Derivative and noise']
                },
                {
                    id: 16,
                    title: 'State-space control: matrices, pole placement and observers',
                    description: 'Describe a system with four matrices, check that you can steer and see every state, place the poles and estimate the states that you do not measure',
                    topics: ['State-space matrices', 'Reachability and observability', 'Pole placement', 'Luenberger observer']
                },
                {
                    id: 17,
                    title: 'The Kalman filter: combining a model with a noisy sensor',
                    description: 'Predict with a model, correct with a measurement, choose Q and R and find the gain that the filter settles to',
                    topics: ['Process and sensor noise', 'Predict and update', 'Joseph form', 'Steady-state gain']
                },
                {
                    id: 18,
                    title: 'The loop keeps swinging. Is it the tuning or the valve?',
                    description: 'Watch a sticking valve make a loop swing, see that no gain ends it, and use three tests to tell the valve from the tuning and from a cause outside the loop',
                    topics: ['Sticking valve', 'A swing that no gain ends', 'Manual test', 'Time in automatic']
                }
            ]
        },
        // ========== MODULE 4: Semiconductors and Diodes ==========
        {
            id: 4,
            title: 'Semiconductors and Diodes',
            description: 'Where 0.7 V, 26 mV and the exponential come from - and diodes at the level you actually use them',
            lessons: [
                {
                    id: 1,
                    title: 'The pn Junction and the Exponential',
                    description: 'VT = kT/q, the diode equation, 60 mV/decade, and the -2 mV/degC derived',
                    topics: ['VT = kT/q = 25.85 mV', 'Shockley equation and ideality factor', '60 mV per decade', 'rd = nVT/ID', 'Tempco derived from Eg']
                },
                {
                    id: 2,
                    title: 'Diodes in Practice: an Overview',
                    description: 'Rectification, clamping and protection at the level an engineer uses them',
                    topics: ['Ripple = I/(f·C)', 'Peak-to-average current ratio', 'Choosing a rectifier', 'TVS, Schottky clamps, why zeners faded']
                },
                {
                    id: 3,
                    title: 'Interview Prep — Semiconductors and Diodes',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['60 mV per decade', 'Why -2 mV/degC, and the bandgap', 'Average vs RMS vs peak', 'Schottky reverse runaway']
                },
                {
                    id: 4,
                    title: 'How carriers move: drift, diffusion and the band diagram',
                    description: 'Watch the barrier, the empty region and the capacitance of a junction change with voltage',
                    topics: ['Drift and mobility', 'Diffusion', 'Fermi level', 'Depletion width']
                }
            ]
        },
        // ========== MODULE 5: Transistor Intuition (BJT) ==========
        {
            id: 5,
            title: 'Transistor Intuition (BJT)',
            description: 'Device-level understanding of bipolar junction transistors',
            lessons: [
                {
                    id: 1,
                    title: 'BJT as Voltage-Controlled Current Source',
                    description: 'Ebers-Moll model, gm, re, temperature effects',
                    topics: ['IC vs VBE exponential curve', 'gm = IC/VT = 40×IC(mA)', 're = 25/IC(mA)', 'VBE drift: -2.1 mV/°C']
                },
                {
                    id: 2,
                    title: 'The BJT Small-Signal Model',
                    description: 'gm, r-pi and ro derived from the exponential, and exactly how small a small signal has to be',
                    topics: ['Linearizing the exponential: the Taylor argument', 'gm = IC/VT, with no device parameter in it', 'r-pi = beta/gm and ro = VA/IC', 'Intrinsic gain gm*ro = VA/VT, independent of bias', 'The T-model and re = VT/IE', 'HD2 = Vpeak/4VT: the 1 mV rule, derived']
                },
                {
                    id: 3,
                    title: 'BJT High-Frequency AC Model',
                    description: 'Miller effect, fT, and hybrid-pi capacitances',
                    topics: ['Cπ and Cμ', 'Miller multiplication', 'Gain-bandwidth product', 'fT vs IC curve']
                },
                {
                    id: 4,
                    title: 'The Miller Effect, Derived',
                    description: 'How 4 pF between collector and base set the bandwidth of a common-emitter stage',
                    topics: ['Zin = Z/(1-Av), in four lines', 'Ceff = C(1+A) at the input, C(1+1/A) at the output', 'Open-circuit time constants as the cross-check', 'Gain-bandwidth = 1/2*pi*Rs*Cmu, independent of gain', 'The right-half-plane zero at gm/Cmu', 'Cascode, common-base, stiffer source, less gain']
                },
                {
                    id: 5,
                    title: 'DC Biasing Techniques',
                    description: 'Fixed, voltage-divider, and emitter bias',
                    topics: ['β-independent design', 'Stiffness rule', 'Thermal stability', 'Q-point calculation']
                },
                {
                    id: 6,
                    title: 'Common-Emitter Amplifier',
                    description: 'Gain, biasing, input/output impedance',
                    topics: ['G = -RC/(RE + re)', 'Voltage divider bias', 'Phase inversion', 'Clipping behavior']
                },
                {
                    id: 7,
                    title: 'Emitter Follower (Common-Collector)',
                    description: 'Unity gain buffer with high input impedance',
                    topics: ['Av ≈ 1', 'Zin = β(RE + re)', 'Zout = RS/β + re', 'Current gain']
                },
                {
                    id: 8,
                    title: 'Common-Base Amplifier',
                    description: 'Low input impedance, high frequency performance',
                    topics: ['Zin ≈ re', 'No Miller effect', 'Current buffer', 'Cascode lower device']
                },
                {
                    id: 9,
                    title: 'BJT as a Switch',
                    description: 'Saturation, cutoff, and switching times',
                    topics: ['Saturation conditions', 'Forced β', 'Storage time', 'Speed-up capacitor']
                },
                {
                    id: 10,
                    title: 'Cascode Amplifier',
                    description: 'CE-CB cascade for high bandwidth and gain',
                    topics: ['Miller elimination', 'Output impedance', 'Voltage gain', 'Folded cascode']
                },
                {
                    id: 11,
                    title: 'Differential Pair',
                    description: 'How the diff pair creates op-amp front-end',
                    topics: ['Transfer characteristic', 'Gdiff = RC/(2(RE + re))', 'CMRR with current source tail', 'Common-mode rejection']
                },
                {
                    id: 12,
                    title: 'Current Mirrors',
                    description: 'Simple, Wilson, and cascode configurations',
                    topics: ['Matched transistor principle', 'Output impedance comparison', 'Compliance range', 'Early effect']
                },
                {
                    id: 13,
                    title: 'BJT Active Loads',
                    description: 'Current source loads for high gain',
                    topics: ['Current source vs resistor', 'Gain = gm × ro', 'Output swing', 'Common-mode range']
                },
                {
                    id: 14,
                    title: 'Darlington and Sziklai Pairs',
                    description: 'Compound transistors for high β',
                    topics: ['β multiplication', 'VBE(sat) = 2VBE', 'Sziklai (complementary)', 'Speed vs gain']
                },
                {
                    id: 15,
                    title: 'BJT Frequency Response',
                    description: 'fT, fβ, and high-frequency limitations',
                    topics: ['Transition frequency', 'Miller effect', 'Hybrid-pi model', 'Bandwidth estimation']
                },
                {
                    id: 16,
                    title: 'BJT Amplifier Distortion',
                    description: 'Nonlinearity, harmonic distortion, and intermodulation',
                    topics: ['Exponential nonlinearity', 'THD analysis', 'Emitter degeneration', 'Feedback linearization']
                },
                {
                    id: 17,
                    title: 'BJT Noise Analysis',
                    description: 'Shot noise, thermal noise, 1/f noise',
                    topics: ['in² = 2qIC', 'Noise figure', 'Optimal collector current', 'Low-noise design']
                },
                {
                    id: 18,
                    title: 'Temperature Compensation Techniques',
                    description: 'Bias stability and drift cancellation',
                    topics: ['Diode compensation', 'PTAT currents', 'Matched pairs', 'Thermal tracking']
                },
                {
                    id: 19,
                    title: 'Multistage Amplifier Design',
                    description: 'Cascading gain stages, coupling, and feedback',
                    topics: ['DC coupling', 'Impedance matching', 'Overall gain', 'Feedback techniques']
                },
                {
                    id: 20,
                    title: 'BJT in Bandgap References',
                    description: 'PTAT + CTAT for stable voltage reference',
                    topics: ['ΔVBE generation', '1.2 V reference', 'Temperature coefficient', 'Curvature correction']
                },
                {
                    id: 21,
                    title: 'BJT Current Limiters and Foldback Protection',
                    description: 'Overcurrent protection circuits',
                    topics: ['Simple current limit', 'Foldback characteristic', 'Safe operating area', 'Sense resistor']
                },
                {
                    id: 22,
                    title: 'BJT Oscillators',
                    description: 'Colpitts, Hartley, and crystal oscillators',
                    topics: ['Barkhausen criterion', 'Tank circuit', 'Start-up conditions', 'Amplitude limiting']
                },
                {
                    id: 23,
                    title: 'Emitter Follower Oscillation',
                    description: 'Parasitic oscillation and why output looks inductive',
                    topics: ['Inductive output impedance', 'Capacitive load instability', 'Base stopper resistor', 'Ferrite beads']
                },
                {
                    id: 24,
                    title: 'Wideband BJT Amplifiers',
                    description: 'Design for maximum bandwidth',
                    topics: ['Load capacitance reduction', 'Shunt peaking', 'Distributed amplifiers', 'Cherry-Hooper']
                },
                {
                    id: 25,
                    title: 'Low-Current BJT Operation',
                    description: 'Micropower design and β degradation',
                    topics: ['β vs IC at low currents', 'Leakage currents', 'fT reduction', 'Precision bias']
                },
                {
                    id: 26,
                    title: 'High-Current BJT Effects',
                    description: 'Kirk effect, β droop, and quasi-saturation',
                    topics: ['High-level injection', 'Base widening', 'Current crowding', 'fT degradation']
                },
                {
                    id: 27,
                    title: 'BJT SPICE Modeling',
                    description: 'Gummel-Poon model parameters and simulation',
                    topics: ['IS, BF, BR', 'Early voltage VA', 'Transit time TF', 'Capacitance parameters']
                },
                {
                    id: 28,
                    title: 'Translinear Circuits',
                    description: 'Log-domain signal processing with BJTs',
                    topics: ['Translinear principle', 'Analog multipliers', 'RMS-to-DC converters', 'Log amplifiers']
                },
                {
                    id: 29,
                    title: 'BJT Output Stages',
                    description: 'Class A, B, AB push-pull designs',
                    topics: ['Crossover distortion', 'Vbe multiplier bias', 'Thermal stability', 'Quasi-complementary']
                },
                {
                    id: 30,
                    title: 'BJT vs MOSFET Trade-offs',
                    description: 'When to use BJT over MOSFET and vice versa',
                    topics: ['gm per current', 'Input impedance', 'Noise performance', 'Matching']
                },
                {
                    id: 31,
                    title: 'High-Speed BJT Circuits',
                    description: 'ECL logic and fast switching',
                    topics: ['ECL gates', 'Non-saturating design', 'Current steering', 'Transmission line drivers']
                },
                {
                    id: 32,
                    title: 'BJT Bootstrapping Techniques',
                    description: 'Increasing input impedance and swing',
                    topics: ['Bootstrap capacitor', 'Constant current drive', 'Voltage swing extension', 'Stability considerations']
                },
                {
                    id: 33,
                    title: 'BJT in Feedback Amplifiers',
                    description: 'Series-shunt, shunt-series feedback topologies',
                    topics: ['Four feedback topologies', 'Gain desensitization', 'Bandwidth extension', 'Input/output impedance']
                },
                {
                    id: 34,
                    title: 'Precision BJT Matched Pairs',
                    description: 'Matched transistors for precision analog',
                    topics: ['VBE matching', 'Thermal coupling', 'MAT02/MAT03', 'Differential offset']
                },
                {
                    id: 35,
                    title: 'Power BJTs and Thermal Design',
                    description: 'SOA, thermal resistance, and heatsinking',
                    topics: ['Secondary breakdown', 'RθJC/RθJA', 'Thermal runaway', 'Derating curves']
                },
                {
                    id: 36,
                    title: 'Choosing a Transistor from a Datasheet',
                    description: 'Picking a part rather than recognizing one - worked through until the answer is "use a MOSFET"',
                    topics: ['Beta: 3:1 guaranteed, a hump over current, +0.5%/degC', 'Design for beta-min AND for beta = infinity', 'BVCEO binds; BVEBO is the one that gets violated', 'Forced beta, and why datasheets use 10', 'Tj = Ta + Pd*RthJA, and why the front-page PD is a fiction', 'SOA and second breakdown in linear mode']
                },
                {
                    id: 37,
                    title: 'Industry BJT Selection Guide',
                    description: 'Choosing the right BJT for your application',
                    topics: ['2N3904/2N3906', 'BC547/BC557', 'Power transistors', 'RF transistors']
                },
                {
                    id: 38,
                    title: 'BJT Design Case Studies',
                    description: 'Real-world designs analyzed step by step',
                    topics: ['20 V 5 ns amplifier', 'Audio power amp', 'Precision current source', 'RF LNA design']
                },
                {
                    id: 39,
                    title: 'Design: A Current Mirror from a Datasheet',
                    description: 'An error budget against a real spec, and choosing the part that meets it',
                    topics: ['VBE mismatch = dVBE/VT', 'Matched pairs: 2N3904 vs BCM847BS vs MAT12', 'Emitter degeneration: money or headroom', 'Early effect and the cascode fix']
                },
                {
                    id: 40,
                    title: 'Interview Prep — BJTs',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['gm = Ic/VT from the exponential', 'Gain as an impedance ratio', 'Miller and the cascode', 'Ranking current-mirror errors']
                }
            ]
        },
        // ========== MODULE 6: FET/MOSFET Fundamentals ==========
        {
            id: 6,
            title: 'FET/MOSFET Fundamentals',
            description: 'Device intuition, switching, biasing, and CMOS basics',
            lessons: [
                {
                    id: 1,
                    title: 'MOSFET Fundamentals',
                    description: 'Transfer curve, threshold, and gm intuition',
                    topics: ['ID vs VGS', 'Threshold and overdrive', 'gm intuition', 'Square-law vs reality']
                },
                {
                    id: 2,
                    title: 'MOSFET Small-Signal Model and gm',
                    description: 'Where gm comes from, and why it grows only as the square root of current',
                    topics: ['gm = sqrt(2k·ID) = 2ID/Vov', 'Square-root vs linear against the BJT', 'ro and intrinsic gain 2VA/Vov', 'Ciss/Coss/Crss to Cgs/Cgd']
                },
                {
                    id: 3,
                    title: 'The Common-Source Amplifier',
                    description: 'The FET voltage amplifier, and biasing it so the gain equation stays true',
                    topics: ['Av = -gm(RD||ro)', 'Source degeneration and -RD/RS', 'Worked 12 V design', 'Why fixed-VGS biasing fails on Vth spread']
                },
                {
                    id: 4,
                    title: 'The Source Follower (Common-Drain)',
                    description: 'The FET buffer, and the body effect that stops its gain reaching one',
                    topics: ['Av = gm/(gm+gmb+1/RS)', 'The 1/(1+chi) ceiling', 'Zout = 1/(gm+gmb)', 'Asymmetric slew, and why push-pull exists']
                },
                {
                    id: 5,
                    title: 'The Common-Gate Amplifier',
                    description: 'Low Zin by design, non-inverting gain, and no Miller effect at all',
                    topics: ['Zin = 1/(gm+gmb)', 'Current buffer, Ai = 1', 'Why there is no Miller', '50 ohm RF match', 'All three configurations compared']
                },
                {
                    id: 6,
                    title: 'What the Square Law Gets Wrong',
                    description: 'Where the model breaks: subthreshold, velocity saturation, and real Vth spread',
                    topics: ['Subthreshold exponential region', 'Velocity saturation and short channels', 'Channel-length modulation', 'Vth spread, matching and temperature']
                },
                {
                    id: 7,
                    title: 'Body Effect & Back Gate',
                    description: 'Threshold shift with VSB and gmb',
                    topics: ['Vth(VSB)', 'gmb path', 'Source follower headroom', 'Body diode']
                },
                {
                    id: 8,
                    title: 'MOSFET Amplifiers',
                    description: 'Common-source gain and biasing concepts',
                    topics: ['Common-source', 'Source degeneration', 'gm·RD gain', 'Bias networks']
                },
                {
                    id: 9,
                    title: 'MOSFET Current Mirrors',
                    description: 'Bias current generation for analog ICs',
                    topics: ['Diode-connected device', 'Channel-length modulation error', 'Cascode mirror', 'Compliance voltage']
                },
                {
                    id: 10,
                    title: 'CMOS Inverter Fundamentals',
                    description: 'VTC, noise margins, and dynamic power',
                    topics: ['VTC shape', 'Switching point', 'Dynamic energy', 'Short-circuit current']
                },
                {
                    id: 11,
                    title: 'MOSFET as a Switch',
                    description: 'Power switching concepts and losses',
                    topics: ['Conduction vs switching loss', 'SOA intuition', 'Gate charge', 'Layout sensitivity']
                },
                {
                    id: 12,
                    title: 'MOSFET Switching',
                    description: 'Regions of operation and switching behavior',
                    topics: ['Cutoff/Triode/Saturation', 'RDS(on)', 'Miller effect', 'Switching loss intuition']
                },
                {
                    id: 13,
                    title: 'Gate Drive Design',
                    description: 'Qg, Rg, Miller, and driver sizing',
                    topics: ['Qg/Vdrv/fsw power', 'Peak gate current', 'Ring/EMI control', 'Dedicated drivers']
                },
                {
                    id: 14,
                    title: 'MOSFET Gate Drivers',
                    description: 'Driving gate charge fast enough to keep switching loss down',
                    topics: ['Gate charge (Qg) curve', 'Driver topologies', 'Gate resistor selection', 'Ringing and shoot-through']
                },
                {
                    id: 15,
                    title: 'Body Diode and Synchronous Rectification',
                    description: 'Intrinsic diode behavior and replacing diodes with FETs',
                    topics: ['Body diode structure', 'Reverse recovery', 'Sync rect loss savings', 'Dead-time conduction']
                },
                {
                    id: 16,
                    title: 'MOSFET Safe Operating Area',
                    description: 'SOA limits and why linear-mode operation is dangerous',
                    topics: ['SOA diagram regions', 'Thermal vs Rds(on) limits', 'Spirito effect', 'Hot-swap sizing']
                },
                {
                    id: 17,
                    title: 'Power MOSFET Thermal Design',
                    description: 'Loss estimates and junction temperature',
                    topics: ['I^2R loss', 'Switching loss', 'RθJA/JC', 'Thermal margins']
                },
                {
                    id: 18,
                    title: 'Thermal Management for Power MOSFETs',
                    description: 'Thermal resistance networks and PCB heat spreading',
                    topics: ['Rth thermal-electrical analogy', 'Rtheta-JA vs JC', 'Copper pour and vias', 'Heatsink selection']
                },
                {
                    id: 19,
                    title: 'MOSFET Paralleling Techniques',
                    description: 'Sharing current between devices, statically and dynamically',
                    topics: ['Static sharing via Rds(on)', 'Dynamic mismatch', 'Kelvin source connection', 'Per-device gate resistors']
                },
                {
                    id: 20,
                    title: 'Avalanche Energy and MOSFET Ruggedness',
                    description: 'Surviving inductive turn-off without a freewheel path',
                    topics: ['Avalanche breakdown', 'E = 1/2 L I^2', 'EAS vs EAR ratings', 'Unclamped inductive switching']
                },
                {
                    id: 21,
                    title: 'Current Sensing Techniques with MOSFETs',
                    description: 'Sense resistors versus Rds(on) sensing',
                    topics: ['Sense resistor sizing', 'Burden voltage', 'Rds(on) tempco error', 'High-side vs low-side']
                },
                {
                    id: 22,
                    title: 'Wide Bandgap Semiconductors (GaN and SiC)',
                    description: 'What GaN and SiC change versus silicon',
                    topics: ['2DEG / HEMT structure', 'GaN device types', 'Gate voltage limits', 'SiC advantages']
                },
                {
                    id: 23,
                    title: 'MOSFET Applications',
                    description: 'Current sources, analog switches, and blocks',
                    topics: ['Current source/sink', 'Transmission gate intuition', 'Body diode', 'Tradeoffs']
                },
                {
                    id: 24,
                    title: 'MOSFET Selection for Power Applications',
                    description: 'Picking a part from the datasheet numbers that matter',
                    topics: ['Key selection parameters', 'Rds(on) vs Qg trade-off', 'Conduction + switching loss', 'Package choice']
                },
                {
                    id: 25,
                    title: 'Industry MOSFET Selection Guide',
                    description: 'A repeatable process for choosing a switch',
                    topics: ['Figure of merit (Rds(on) x Qg)', 'Current derating', 'Logic level vs standard gate', '48 V system considerations']
                },
                {
                    id: 26,
                    title: 'Interview Prep — MOSFETs',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['gm goes as sqrt(Id)', 'Body effect and the source follower', 'Three loss terms', 'Cdv/dt turn-on']
                }
            ]
        },
        // ========== MODULE 7: Output Stages & Complementary Circuits ==========
        {
            id: 7,
            title: 'Output Stages & Complementary Circuits',
            description: 'Push-pull, CMOS, open-drain, current sources',
            lessons: [
                {
                    id: 1,
                    title: 'Class A Output Stages',
                    description: 'Class A topologies, efficiency and heat',
                    topics: ['25% maximum efficiency', 'Quiescent power', 'Worst dissipation at idle', 'Thermal design']
                },
                {
                    id: 2,
                    title: 'Class AB Push-Pull Output Stages',
                    description: 'Class AB operation, bias methods and crossover distortion',
                    topics: ['Complementary pair', 'Crossover distortion', 'Bias methods', 'Quiescent current']
                },
                {
                    id: 3,
                    title: 'Rail-to-Rail Output Stages',
                    description: 'Getting the output swing close to both rails, and what it costs',
                    topics: ['Common-source/emitter output', 'Vsat rises with load', 'Usable output swing', 'Trade-offs']
                },
                {
                    id: 4,
                    title: 'Output Protection Circuits',
                    description: 'Current limiting, foldback, thermal shutdown and reverse voltage',
                    topics: ['Sense-resistor current limit', 'Foldback and SOA', 'Short-circuit dissipation', 'ESD protection']
                },
                {
                    id: 5,
                    title: 'Class AB Biasing Techniques',
                    description: 'Eliminating crossover distortion',
                    topics: ['Biasing goals', 'Vbe multiplier', 'Thermal tracking', 'Quiescent current']
                },
                {
                    id: 6,
                    title: 'Totem-Pole and H-Bridge Drivers',
                    description: 'Bidirectional power stage driving',
                    topics: ['Totem-pole features', 'H-bridge topology', 'Dead time', 'Shoot-through prevention']
                },
                {
                    id: 7,
                    title: 'Gate Drivers and Bootstrap Circuits',
                    description: 'Driving high-side MOSFETs',
                    topics: ['Gate driver requirements', 'Bootstrap operation', 'Charge pump', 'Refresh requirements']
                },
                {
                    id: 8,
                    title: 'Level Shifters for Output Stages',
                    description: 'Voltage translation for power stages',
                    topics: ['Level shifting needs', 'MOSFET methods', 'Dedicated ICs', 'Speed considerations']
                },
                {
                    id: 9,
                    title: 'Current Limiting and Protection',
                    description: 'Overcurrent protection circuits',
                    topics: ['Protection types', 'Current sensing', 'Foldback limiting', 'Fast shutdown']
                },
                {
                    id: 10,
                    title: 'Cascode and Darlington Configurations',
                    description: 'Compound transistor configurations',
                    topics: ['Cascode benefits', 'Darlington gain', 'Sziklai pair', 'Speed vs gain']
                },
                {
                    id: 11,
                    title: 'Power MOSFET Selection',
                    description: 'Choosing MOSFETs for power stages',
                    topics: ['Key parameters', 'Rds(on) vs Qg', 'Package selection', 'SOA considerations']
                },
                {
                    id: 12,
                    title: 'IGBT Selection and Drive',
                    description: 'High-power IGBT applications',
                    topics: ['IGBT advantages', 'Gate drive requirements', 'Turn-off control', 'Short-circuit rating']
                },
                {
                    id: 13,
                    title: 'Parallel and Series Connected Devices',
                    description: 'Multi-device power stages',
                    topics: ['Parallel connection', 'Series connection', 'Current sharing', 'Voltage sharing']
                },
                {
                    id: 14,
                    title: 'Thermal Design for Output Stages',
                    description: 'Heatsinking and thermal management',
                    topics: ['Thermal goals', 'Heatsink selection', 'Thermal interface', 'Temperature monitoring']
                },
                {
                    id: 15,
                    title: 'Interview Prep — Output Stages',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['Worst heat is at 63% swing', 'Bolt the bias to the heatsink', 'Foldback and its start-up trap', 'Reactive load lines and SOA']
                }
            ]
        },
        // ========== MODULE 8: Advanced Analog Blocks ==========
        {
            id: 8,
            title: 'Advanced Analog Blocks',
            description: 'PLL, bandgap references, precision techniques',
            lessons: [
                {
                    id: 1,
                    title: 'Phase-Locked Loop (PLL) Basics',
                    description: 'Block diagram, frequency synthesis',
                    topics: ['fout = N × fref', 'Phase detector', 'Loop filter', 'Lock time']
                },
                {
                    id: 2,
                    title: 'Bandgap Voltage References',
                    description: 'PTAT + CTAT combination',
                    topics: ['VBE tempco', 'ΔVBE PTAT', '1.2 V reference', 'Curvature compensation']
                },
                {
                    id: 3,
                    title: 'Precision Analog Techniques',
                    description: 'Chopper, auto-zero, correlated double sampling',
                    topics: ['Offset cancellation', 'Chopper ripple', 'Bandwidth limit', 'kT/C noise']
                },
                {
                    id: 4,
                    title: 'Log/Antilog Amplifiers',
                    description: 'Logarithmic compression and expansion circuits',
                    topics: ['BJT log conformity', 'Temperature compensation', 'Dynamic range compression', 'Multiplier/divider applications']
                },
                {
                    id: 5,
                    title: 'Sample and Hold Circuits',
                    description: 'Acquisition time, droop rate, and aperture jitter',
                    topics: ['Track/hold modes', 'Droop rate calculation', 'Aperture jitter', 'Feedthrough rejection']
                },
                {
                    id: 6,
                    title: 'Analog Multiplexers',
                    description: 'Channel selection, on-resistance, charge injection',
                    topics: ['Ron vs signal voltage', 'Break-before-make timing', 'Charge injection', 'Crosstalk']
                },
                {
                    id: 7,
                    title: 'Peak Detectors',
                    description: 'Envelope detection and peak hold circuits',
                    topics: ['Diode peak detector', 'Op-amp precision detector', 'Decay time constant', 'Reset mechanisms']
                },
                {
                    id: 8,
                    title: 'Voltage-Controlled Oscillators and Filters',
                    description: 'Voltage-controlled oscillators and filters',
                    topics: ['VCO gain (Hz/V)', 'Linearity requirements', 'VCF tuning range', 'OTA-based implementations']
                },
                {
                    id: 9,
                    title: 'Charge Pumps',
                    description: 'Voltage multiplication and inversion circuits',
                    topics: ['Dickson charge pump', 'Voltage doubler/inverter', 'Output impedance', 'Ripple reduction']
                },
                {
                    id: 10,
                    title: 'Analog Computation Circuits',
                    description: 'Multipliers, dividers, and RMS-to-DC converters',
                    topics: ['Gilbert cell multiplier', 'Log-antilog divider', 'True RMS detection', 'Thermal RMS converters']
                }
            ]
        },
        // ========== MODULE 9: Oscillators & Timing Circuits ==========
        {
            id: 9,
            title: 'Oscillators & Timing Circuits',
            description: 'LC, RC, crystal oscillators, 555 timer, Schmitt triggers',
            lessons: [
                {
                    id: 1,
                    title: 'LC Oscillators (Colpitts, Hartley)',
                    description: 'Barkhausen criterion, frequency calculation',
                    topics: ['Loop gain ≥ 1', 'Phase shift = 0°', 'Colpitts vs Hartley', 'Tank circuit']
                },
                {
                    id: 2,
                    title: 'RC Oscillators (Wien Bridge)',
                    description: 'Gain requirements, amplitude stabilization',
                    topics: ['fosc = 1/(2πRC)', 'Gain = 3 exactly', 'AGC', 'Lamp stabilization']
                },
                {
                    id: 3,
                    title: 'Crystal Oscillators',
                    description: 'Equivalent circuit, series/parallel resonance',
                    topics: ['Q > 10,000', 'Frequency stability', 'Pierce circuit', 'Load capacitance']
                },
                {
                    id: 4,
                    title: '555 Timer Circuits',
                    description: 'Astable and monostable configurations',
                    topics: ['Frequency formula', 'Duty cycle', 'Pulse width', 'Timing accuracy']
                },
                {
                    id: 5,
                    title: 'Schmitt Triggers & Hysteresis',
                    description: 'Noise immunity, threshold design',
                    topics: ['VUT and VLT', 'Hysteresis calculation', 'Debouncing', 'Square from sine']
                },
                {
                    id: 6,
                    title: 'PLL Fundamentals',
                    description: 'Phase-locked loop architecture',
                    topics: ['PLL components', 'Phase detector', 'Loop filter', 'VCO control']
                },
                {
                    id: 7,
                    title: 'Jitter and Phase Noise',
                    description: 'Timing uncertainty analysis',
                    topics: ['Time domain jitter', 'Frequency domain phase noise', 'Sources', 'Measurement']
                },
                {
                    id: 8,
                    title: 'Clock Distribution Networks',
                    description: 'Clock tree design and skew management',
                    topics: ['Key challenges', 'Buffer selection', 'Topology', 'Skew minimization']
                },
                {
                    id: 9,
                    title: 'Delay Lines and Phase Shifters',
                    description: 'Precision timing adjustment',
                    topics: ['Delay applications', 'Analog delay lines', 'Digital delays', 'Phase interpolation']
                },
                {
                    id: 10,
                    title: 'Clock Domain Crossing',
                    description: 'Safe data transfer between clock domains',
                    topics: ['CDC challenges', 'Synchronizers', 'FIFO crossing', 'Gray coding']
                },
                {
                    id: 11,
                    title: 'Real-Time Clocks and Timekeeping',
                    description: 'RTC design and backup power',
                    topics: ['RTC features', 'Crystal selection', 'Backup power', 'Calendar functions']
                },
                {
                    id: 12,
                    title: 'Watchdog Timers',
                    description: 'System health monitoring',
                    topics: ['Watchdog functions', 'Windowed operation', 'Reset behavior', 'Implementation']
                },
                {
                    id: 13,
                    title: 'PWM Generation and Timing',
                    description: 'Pulse width modulation circuits',
                    topics: ['PWM applications', 'Timer architecture', 'Resolution', 'Deadtime insertion']
                },
                {
                    id: 14,
                    title: 'Input Capture and Frequency Measurement',
                    description: 'External timing measurement',
                    topics: ['Applications', 'Capture modes', 'Accuracy', 'Edge detection']
                },
                {
                    id: 15,
                    title: 'Spread Spectrum Clocking',
                    description: 'EMI reduction through frequency modulation',
                    topics: ['SSC benefits', 'Modulation profiles', 'EMI compliance', 'System impacts']
                }
            ]
        },
        // ========== MODULE 10: Practical Skills ==========
        {
            id: 10,
            title: 'Practical Skills',
            description: 'Oscilloscope, PCB layout, troubleshooting workflow',
            lessons: [
                {
                    id: 1,
                    title: 'Oscilloscope Techniques',
                    description: 'Probing, measurements, common mistakes',
                    topics: ['Probe compensation', 'Bandwidth requirements', 'Ground lead length', 'Common errors']
                },
                {
                    id: 2,
                    title: 'Component Selection',
                    description: 'Choosing resistors, capacitors and inductors for the job',
                    topics: ['Tolerance and tempco', 'Capacitor dielectrics', 'Power derating', 'Inductor saturation']
                },
                {
                    id: 3,
                    title: 'PCB Layout for Analog Circuits',
                    description: 'Ground planes, bypass caps, analog/digital separation',
                    topics: ['Return paths', 'Bypass cap placement', 'Trace impedance', 'Layer stack']
                },
                {
                    id: 4,
                    title: 'Soldering and Rework Techniques',
                    description: 'Hand soldering, SMD rework, IPC standards',
                    topics: ['Good solder joint', 'SMD rework', 'Common defects', 'IPC standards']
                },
                {
                    id: 5,
                    title: 'Test Equipment Essentials',
                    description: 'Multimeters, LCR meters, power supplies',
                    topics: ['Core equipment', 'Measurement accuracy', 'Equipment calibration', 'Safety considerations']
                },
                {
                    id: 6,
                    title: 'Signal Integrity Basics',
                    description: 'Transmission lines, reflections, crosstalk',
                    topics: ['Critical speed', 'Impedance matching', 'Termination', 'Eye diagrams']
                },
                {
                    id: 7,
                    title: 'Thermal Design and Heat Management',
                    description: 'Thermal resistance, derating, cooling',
                    topics: ['Thermal resistance network', 'Junction temperature', 'Heatsink selection', 'Forced air cooling']
                },
                {
                    id: 8,
                    title: 'EMC/EMI Fundamentals',
                    description: 'Emissions, immunity, and compliance',
                    topics: ['EMI sources', 'EMC standards', 'Filtering techniques', 'Shielding']
                },
                {
                    id: 9,
                    title: 'Prototyping Best Practices',
                    description: 'Breadboard to PCB transitions',
                    topics: ['Prototyping stages', 'Component selection', 'Test points', 'Design for debug']
                },
                {
                    id: 10,
                    title: 'Debugging Analog Circuits',
                    description: 'Systematic analog troubleshooting',
                    topics: ['First rule', 'DC operating point', 'Signal tracing', 'Common failures']
                },
                {
                    id: 11,
                    title: 'Documentation and Schematics',
                    description: 'Professional schematic and documentation practices',
                    topics: ['Schematic best practices', 'BOM creation', 'Design notes', 'Revision control']
                },
                {
                    id: 12,
                    title: 'Design for Manufacturing (DFM)',
                    description: 'Manufacturing-ready design practices',
                    topics: ['DFM goal', 'Component placement', 'Panelization', 'Test coverage']
                },
                {
                    id: 13,
                    title: 'Environmental Testing and Reliability',
                    description: 'Temperature, humidity, and vibration testing',
                    topics: ['Environmental stresses', 'HALT/HASS', 'Reliability prediction', 'Failure analysis']
                },
                {
                    id: 14,
                    title: 'Interview Prep — Measurement and Debug',
                    description: '"Here is a board that does not work" — the question the decision turns on',
                    topics: ['Power first, at the pin', 'Bisect, do not sweep', 'Validate the instrument', 'A rare failure is a distribution']
                },
                {
                    id: 15,
                    title: 'Who owns your design?',
                    description: 'See how a public demo starts the patent clock and compare four kinds of protection',
                    topics: ['Patents and filing dates', 'Copyright', 'Trademarks', 'Trade secrets']
                },
                {
                    id: 16,
                    title: 'How much current can a connector carry?',
                    description: 'Find out why 40 contacts carry less than ten times the current of 4, and read the limit in a data sheet',
                    topics: ['Current per contact', 'Supply and return contacts', 'Heating above the air', 'Matings of a connector']
                },
                {
                    id: 17,
                    title: 'How do you turn a log file into a verdict?',
                    description: 'Read a production CSV log in Python, handle missing readings and mixed units, and separate valid yield from invalid rows',
                    topics: ['Python csv module', 'Unit scaling', 'PASS, FAIL and INVALID verdicts', 'Yield and float boundaries']
                },
                {
                    id: 18,
                    title: 'How does a script talk to a bench meter?',
                    description: 'Send SCPI commands and line endings, read replies and the error queue, and avoid timeouts and stale errors',
                    topics: ['SCPI queries', 'Line endings and timeouts', 'SYST:ERR? queue', 'PyVISA automation']
                }
            ]
        },
        // ========== MODULE 11: Design Trade-offs Workshop ==========
        {
            id: 11,
            title: 'Design Trade-offs Workshop',
            description: 'Performance-Power-Cost triangle, component selection',
            lessons: [
                {
                    id: 1,
                    title: 'Speed vs Accuracy Trade-offs',
                    description: 'Fundamental constraints in analog design',
                    topics: ['Performance', 'Power', 'Cost', 'Can optimize any two']
                },
                {
                    id: 2,
                    title: 'Power vs Performance Trade-offs',
                    description: 'Power budgets, battery life and low-power techniques',
                    topics: ['Slew rate vs bias current', 'Noise vs power', 'Battery life', 'Op-amp figure of merit']
                },
                {
                    id: 3,
                    title: 'Cost vs Performance Trade-offs',
                    description: 'BOM cost, where to save and where to spend',
                    topics: ['Cost vs tolerance', 'Calibration', 'Ratiometric design', 'Total cost of ownership']
                },
                {
                    id: 4,
                    title: 'System-Level Trade-offs',
                    description: 'Allocating error and gain across a signal chain',
                    topics: ['RSS error combination', 'Dominant error source', 'Input-referred noise', 'Where to add gain']
                },
                {
                    id: 5,
                    title: 'Noise vs Bandwidth Trade-offs',
                    description: 'Fundamental noise-bandwidth relationship',
                    topics: ['Key relationships', 'Noise integration', 'Filtering trade-offs', 'Optimal bandwidth']
                },
                {
                    id: 6,
                    title: 'Size vs Performance Trade-offs',
                    description: 'Component size impact on performance',
                    topics: ['Size impacts', 'Parasitics', 'Thermal constraints', 'Miniaturization limits']
                },
                {
                    id: 7,
                    title: 'Stability vs Transient Response Trade-offs',
                    description: 'Phase margin and response optimization',
                    topics: ['Stability metrics', 'Transient response', 'Compensation trade-offs', 'Design criteria']
                },
                {
                    id: 8,
                    title: 'Analog vs Digital Implementation Trade-offs',
                    description: 'When to use analog vs digital processing',
                    topics: ['Analog advantages', 'Digital advantages', 'Hybrid systems', 'Cost considerations']
                },
                {
                    id: 9,
                    title: 'Resolution vs Speed Trade-offs',
                    description: 'ADC/DAC resolution and sample rate balance',
                    topics: ['Resolution factors', 'Speed factors', 'ADC architecture selection', 'System optimization']
                },
                {
                    id: 10,
                    title: 'Efficiency vs Linearity Trade-offs',
                    description: 'Amplifier efficiency and distortion balance',
                    topics: ['Efficiency metrics', 'Linearity metrics', 'Class selection', 'Predistortion']
                },
                {
                    id: 11,
                    title: 'EMI vs Performance Trade-offs',
                    description: 'EMI mitigation impact on circuit performance',
                    topics: ['EMI sources', 'Mitigation costs', 'Edge rate control', 'Shielding trade-offs']
                },
                {
                    id: 12,
                    title: 'Reliability vs Cost Trade-offs',
                    description: 'Component derating and reliability investment',
                    topics: ['Reliability factors', 'Derating strategies', 'Warranty costs', 'Design lifetime']
                },
                {
                    id: 13,
                    title: 'Thermal Management Trade-offs',
                    description: 'Cooling solutions and their trade-offs',
                    topics: ['Heat sources', 'Cooling methods', 'Cost vs performance', 'Size constraints']
                },
                {
                    id: 14,
                    title: 'Design Margin and Derating',
                    description: 'Setting appropriate design margins',
                    topics: ['Why derate', 'Derating guidelines', 'Application factors', 'Margin analysis']
                },
                {
                    id: 15,
                    title: 'Tolerance Analysis: Worst Case, RSS and Monte Carlo',
                    description: 'Three methods on one rail, and when each answer can be trusted',
                    topics: ['Sensitivity', 'Worst case', 'RSS and its assumption', 'Monte Carlo in LTspice and Python']
                },
                {
                    id: 16,
                    title: 'Trade Studies and Requirements',
                    description: 'Write testable requirements, score the options and test the decision',
                    topics: ['Testable requirements', 'Mandatory criteria first', 'Weighted scoring', 'Sensitivity of the decision']
                },
                {
                    id: 17,
                    title: 'How does a system fail safely?',
                    description: 'Break the parts of an oven one by one and see which faults stay hidden',
                    topics: ['Hazard and safe state', 'Hidden faults', 'Two channels', 'Common causes']
                },
                {
                    id: 18,
                    title: 'Which combination of faults leads to the accident?',
                    description: 'Break the parts of a fault tree, find the single part that is enough, and compare three designs',
                    topics: ['Fault tree', 'AND and OR gates', 'Smallest combinations', 'FMEA']
                },
                {
                    id: 19,
                    title: 'How long may a hidden fault wait?',
                    description: 'Test three ovens, change the time between two tests, and see what a second limiter is worth',
                    topics: ['Proof test', 'Probability of failure on demand', 'Test interval', 'Common causes']
                },
                {
                    id: 20,
                    title: 'Do parts fail early, by chance or from wear?',
                    description: 'Watch 100 fans fail, and read the kind of failure from ten test results',
                    topics: ['Weibull distribution', 'Bathtub curve', 'Weibull plot', 'Mean life']
                }
            ]
        },
        // ========== MODULE 12: Practice Problems & Exercises ==========
        {
            id: 12,
            title: 'Practice Problems & Exercises',
            description: '10 problem sets with progressive difficulty',
            lessons: [
                {
                    id: 1,
                    title: 'Problem Set 1: BJT Basics',
                    description: 'Simple → Medium → Complex progression',
                    topics: ['Bias point calculation', 'CE amplifier design', 'Temperature effects']
                },
                {
                    id: 2,
                    title: 'Problem Set 2: Op-Amp Applications',
                    description: 'Gain, filters, TIA design',
                    topics: ['Inverting/non-inverting', 'Sallen-Key filter', 'TIA stability']
                },
                {
                    id: 3,
                    title: 'Problem Set 3: MOSFET Circuits',
                    description: 'Switches, current mirrors, power',
                    topics: ['RDS(on) calculation', 'Analog switch', 'Buck converter FET']
                },
                {
                    id: 4,
                    title: 'Problem Set 4: Communication Interfaces',
                    description: 'I2C, SPI, level shifting',
                    topics: ['Pull-up sizing', 'Level shifter design', 'Timing analysis']
                },
                {
                    id: 5,
                    title: 'Problem Set 5: System Design Challenge',
                    description: 'Integration, debugging, optimization',
                    topics: ['Sensor interface', 'Error budget', 'Power optimization']
                },
                {
                    id: 6,
                    title: 'Problem Set 6: Power Electronics',
                    description: 'Buck, boost, and flyback converter calculations',
                    topics: ['Inductor sizing', 'Capacitor selection', 'Efficiency calculation', 'Thermal analysis']
                },
                {
                    id: 7,
                    title: 'Problem Set 7: Oscillator Design',
                    description: 'LC, RC, and crystal oscillator problems',
                    topics: ['Barkhausen criterion', 'Frequency calculation', 'Start-up conditions', 'Phase noise']
                },
                {
                    id: 8,
                    title: 'Problem Set 8: Mixed-Signal Design',
                    description: 'ADC/DAC interface and signal conditioning',
                    topics: ['Anti-aliasing filter', 'Driver design', 'Reference selection', 'Noise budget']
                },
                {
                    id: 9,
                    title: 'Problem Set 9: Thermal Design',
                    description: 'Heat dissipation and thermal management',
                    topics: ['Thermal resistance', 'Junction temperature', 'Heatsink sizing', 'Derating']
                },
                {
                    id: 10,
                    title: 'Problem Set 10: EMC/EMI Design',
                    description: 'Filter design and shielding calculations',
                    topics: ['Common-mode filter', 'Shielding effectiveness', 'Conducted emissions', 'Radiated emissions']
                },
                {
                    id: 11,
                    title: 'BJT Operating Regions & Practical Effects',
                    description: 'Cutoff, active and saturation, plus the non-ideal effects',
                    topics: ['Operating regions', 'VCE(sat) and overdrive', 'Beta variation', 'Non-ideal effects']
                },
                {
                    id: 12,
                    title: 'MOSFET Parasitics & Gate Drive',
                    description: 'Parasitic capacitances, gate charge and drive requirements',
                    topics: ['Ciss, Coss, Crss', 'Miller plateau', 'Gate drive power', 'Gate resistor sizing']
                },
                {
                    id: 13,
                    title: 'Op-Amp Stability & Compensation',
                    description: 'Phase margin, capacitive loads and compensation',
                    topics: ['Phase margin > 45 deg', 'Isolation resistor', 'Hidden capacitance', 'Step-response ringing']
                },
                {
                    id: 14,
                    title: 'Power Supply Noise & PSRR',
                    description: 'PSRR against frequency, and what supply noise does to a signal chain',
                    topics: ['PSRR at the switching frequency', 'LDO post-regulation', 'Ferrite and capacitor filtering', 'Noise budget']
                },
                {
                    id: 15,
                    title: 'Design Exercise: Precision Sensor Amplifier',
                    description: 'A sensor amplifier from gain stages to a complete error budget',
                    topics: ['Gain staging', 'Input EMI filtering', 'Error budget (RTI)', 'Anti-alias filter']
                }
            ]
        },
        // ========== MODULE 13: Power Electronics Applications ==========
        {
            id: 13,
            title: 'Power Electronics Applications',
            description: 'MOSFET selection, buck converters, LDO, PMIC',
            lessons: [
                {
                    id: 1,
                    title: 'Linear Regulators',
                    description: 'Dropout, PSRR, noise, efficiency',
                    topics: ['When to use LDO', 'Dropout voltage', 'PSRR vs frequency', 'Thermal limits']
                },
                {
                    id: 2,
                    title: 'Buck Converter Basics',
                    description: 'Vout = D×Vin, inductor current ripple',
                    topics: ['Duty cycle control', 'CCM vs DCM', 'Output ripple', 'Inductor sizing']
                },
                {
                    id: 3,
                    title: 'Boost (Step-Up) Converter',
                    description: 'Vout = Vin/(1-D), inductor sizing and the RHP zero',
                    topics: ['Duty cycle', 'Pulsating output current', 'RHP zero', 'Maximum boost ratio']
                },
                {
                    id: 4,
                    title: 'Flyback and Isolated Topologies',
                    description: 'Isolated conversion, turns ratio and feedback across the barrier',
                    topics: ['Turns ratio', 'VDS stress and leakage', 'Optocoupler + TL431', 'CCM vs DCM']
                },
                {
                    id: 5,
                    title: 'Buck-Boost and SEPIC Converters',
                    description: 'Converters for overlapping input/output ranges',
                    topics: ['Buck-boost topology', 'SEPIC advantages', 'Battery applications', 'Continuous conduction']
                },
                {
                    id: 6,
                    title: 'Synchronous Rectification',
                    description: 'MOSFET-based rectification for efficiency',
                    topics: ['Diode vs MOSFET', 'Dead time control', 'Body diode conduction', 'Efficiency improvement']
                },
                {
                    id: 7,
                    title: 'Control Loop Fundamentals',
                    description: 'Voltage-mode and current-mode control',
                    topics: ['Control objectives', 'Voltage-mode', 'Current-mode', 'Compensation']
                },
                {
                    id: 8,
                    title: 'Power Factor Correction (PFC)',
                    description: 'AC input current shaping for compliance',
                    topics: ['Power factor definition', 'Harmonic distortion', 'Active PFC', 'Standards compliance']
                },
                {
                    id: 9,
                    title: 'Soft Switching and Resonant Converters',
                    description: 'ZVS and ZCS for high-frequency operation',
                    topics: ['Hard switching losses', 'Zero voltage switching', 'Zero current switching', 'LLC resonant']
                },
                {
                    id: 10,
                    title: 'EMI/EMC in Power Converters',
                    description: 'EMI sources and mitigation in switching supplies',
                    topics: ['EMI emission types', 'Input filtering', 'Spread spectrum', 'Snubbers']
                },
                {
                    id: 11,
                    title: 'Thermal Design for Power Converters',
                    description: 'Heat management in power electronics',
                    topics: ['Heat sources', 'Thermal resistance', 'Heatsink selection', 'Thermal interface']
                },
                {
                    id: 12,
                    title: 'Power Sequencing and Hot-Swap',
                    description: 'Controlled power-up and live insertion',
                    topics: ['Sequence requirements', 'Hot-swap protection', 'Inrush limiting', 'Fault detection']
                },
                {
                    id: 13,
                    title: 'Battery Charging Systems',
                    description: 'Li-Ion/LiPo charging profiles and safety',
                    topics: ['Li-Ion characteristics', 'CC/CV charging', 'Battery protection', 'Charging ICs']
                },
                {
                    id: 14,
                    title: 'Digital Power Control and Multi-Phase VRMs',
                    description: 'Modern power management for processors',
                    topics: ['Multi-phase benefits', 'Digital control', 'Current sharing', 'VRM specifications']
                },
                {
                    id: 15,
                    title: 'Multiphase and Coupled-Inductor Voltage Regulators',
                    description: 'Coupled-inductor regulator design, winding polarity, ripple models, implementation and bench validation',
                    topics: ['Interleaving versus coupling', 'Two-winding current model', 'Magnetics and current sensing', 'TLVR secondary loop', 'Simulation and bench validation']
                },
                {
                    id: 16,
                    title: 'How can a switch control a motor if it cannot turn off?',
                    description: 'Delay the pulses of a thyristor bridge and find the average voltage',
                    topics: ['Thyristor', 'Firing angle', 'Controlled rectifier', 'Displacement factor']
                }
            ]
        },
        // ========== MODULE 14: Power Supply Design ==========
        {
            id: 14,
            title: 'Power Supply Design',
            description: 'Complete power supply design techniques',
            lessons: [
                {
                    id: 1,
                    title: 'Decoupling & Bypass Strategy',
                    description: 'Multi-capacitor approach, placement, SRF',
                    topics: ['Value selection by frequency', 'Placement rules', 'ESL minimization', 'DC bias derating']
                },
                {
                    id: 2,
                    title: 'Ferrite Beads & EMI Filtering',
                    description: 'Selection criteria, DC bias effect, pi-filter',
                    topics: ['Impedance at frequency', 'DC resistance', 'Rated current', 'Resonance damping']
                },
                {
                    id: 3,
                    title: 'Grounding Strategy for Mixed-Signal',
                    description: 'One solid plane, partitioning by placement, converter ground pins',
                    topics: ['One solid ground plane', 'Partition by function', 'No trace over splits', 'ADC placement']
                },
                {
                    id: 4,
                    title: 'Boost Converter Design',
                    description: 'Step-up converter topology and component selection',
                    topics: ['Continuous vs discontinuous mode', 'Inductor sizing', 'Diode selection', 'Input/output capacitors']
                },
                {
                    id: 5,
                    title: 'Buck-Boost Converters',
                    description: 'Inverting and non-inverting topologies',
                    topics: ['SEPIC topology', 'Ćuk converter', 'Four-switch buck-boost', 'Mode transitions']
                },
                {
                    id: 6,
                    title: 'Flyback Converters',
                    description: 'Isolated power supply design',
                    topics: ['Transformer design', 'DCM vs CCM operation', 'Snubber circuits', 'Cross-regulation']
                },
                {
                    id: 7,
                    title: 'Power Supply Filtering',
                    description: 'Input and output filter design',
                    topics: ['LC filter design', 'Common-mode filtering', 'Pi-filter topology', 'Damping networks']
                },
                {
                    id: 8,
                    title: 'Soft Start Circuits',
                    description: 'Controlled power-up sequences',
                    topics: ['RC soft-start', 'Current-limited start', 'UVLO implementation', 'Monotonic startup']
                },
                {
                    id: 9,
                    title: 'Current Limiting',
                    description: 'Overcurrent protection techniques',
                    topics: ['Cycle-by-cycle limiting', 'Hiccup mode', 'Foldback limiting', 'Sense resistor design']
                },
                {
                    id: 10,
                    title: 'Power Sequencing',
                    description: 'Multi-rail sequencing and tracking',
                    topics: ['Sequencer ICs', 'RC delay networks', 'Voltage tracking', 'Power-good signals']
                },
                {
                    id: 11,
                    title: 'Interview Prep — Power Supply Design',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['Find the discontinuous loop', 'Transient sizes the output cap', 'Probe grounds lie', 'Why it fails only in the product']
                },
                {
                    id: 12,
                    title: 'Design: Discharging a Rail to a Deadline',
                    description: 'A spec with a number in it, taken end to end to real parts',
                    topics: ['R = t/(C·ln(V0/Vf))', 'Energy has no R in it', 'Gate drive from a rail that outlives it', 'Cmax and hot is the corner']
                },
                {
                    id: 13,
                    title: 'Design: An Analog Power Sequencer',
                    description: 'Three ways to order the rails, and the tolerance analysis that chooses between them',
                    topics: ['Sequencing prevents latch-up', 'An RC times the wrong event', 'A comparator measures the rail', 'Shutdown is the harder half']
                },
                {
                    id: 14,
                    title: 'Choosing a Core, an Air Gap and a Wire',
                    description: 'How to size an inductor so that the core does not saturate and the copper stays cool',
                    topics: ['Magnetic flux and reluctance', 'Air gap', 'Core saturation', 'Winding window and copper loss']
                },
                {
                    id: 15,
                    title: 'Core Loss, Skin Depth and Transformer Windings',
                    description: 'How frequency, flux and current set the turns, the core loss and the wire of a switching transformer',
                    topics: ['Volt-seconds', 'Core loss', 'Skin and proximity effect', 'Litz wire and interleaving']
                }
            ]
        },
        // ========== MODULE 15: Battery Management ==========
        {
            id: 15,
            title: 'Battery Management',
            description: 'Battery charging, protection, and monitoring',
            lessons: [
                {
                    id: 1,
                    title: 'Fuel Gauge Algorithms',
                    description: 'Estimating state of charge, and why every method drifts',
                    topics: ['Voltage vs coulomb counting', 'Impedance track', 'Capacity fade', 'Runtime estimation']
                },
                {
                    id: 2,
                    title: 'Cell Balancing Circuits',
                    description: 'Passive and active balancing, and what imbalance costs you',
                    topics: ['Why cells drift apart', 'Bleed resistors', 'Charge shuttling', 'Top vs bottom balancing']
                },
                {
                    id: 3,
                    title: 'Protection Circuits',
                    description: 'Over-voltage, under-voltage, over-current and thermal cut-offs',
                    topics: ['Protection FET pairs', 'Trip thresholds', 'Recovery behavior', 'Redundancy']
                },
                {
                    id: 4,
                    title: 'Charging Profiles',
                    description: 'CC-CV and what each chemistry demands of a charger',
                    topics: ['Constant current, constant voltage', 'Termination', 'Pre-charge', 'Temperature windows']
                },
                {
                    id: 5,
                    title: 'Battery Chemistry Selection',
                    description: 'Li-ion, LiFePO4, NiMH, lead-acid and what each is for',
                    topics: ['Energy vs power density', 'Cycle life', 'Temperature behavior', 'Safety by chemistry']
                },
                {
                    id: 6,
                    title: 'BMS Integration',
                    description: 'Putting the gauge, balancer and protection together',
                    topics: ['BMS architecture', 'Host communication', 'Fault handling', 'Qualification']
                },
                {
                    id: 7,
                    title: 'Pack Architecture: Series, Parallel and the C-Rate',
                    description: 'How many cells, in what arrangement, and what that costs you',
                    topics: ['S and P notation', 'C-rate', 'High-discharge vs high-energy cells', 'Cell formats', 'Lead-acid and the LiFePO4 drop-in']
                }
            ]
        },
        // ========== MODULE 16: Audio Applications ==========
        {
            id: 16,
            title: 'Audio Applications',
            description: 'Headphone amp, preamp, equalizer, Class D',
            lessons: [
                {
                    id: 1,
                    title: 'Audio Amplifier Fundamentals',
                    description: 'Audio bandwidth, gain staging and distortion',
                    topics: ['20 Hz to 20 kHz', 'Coupling capacitors', 'THD targets', 'Headroom']
                },
                {
                    id: 2,
                    title: 'Headphone and Line Drivers',
                    description: 'Driving headphones and line inputs',
                    topics: ['Power from SPL and sensitivity', 'Line levels', 'Output impedance and damping', 'DC protection']
                },
                {
                    id: 3,
                    title: 'Microphone Preamps',
                    description: 'Low-noise gain, phantom power and balanced inputs',
                    topics: ['Equivalent input noise', 'Thermal noise', '48 V phantom power', 'Balanced inputs']
                },
                {
                    id: 4,
                    title: 'Class D Amplifier Concepts',
                    description: 'PWM modulation, efficiency, LC filter',
                    topics: ['PWM generation', '90%+ efficiency', 'Output filter', 'EMI considerations']
                },
                {
                    id: 5,
                    title: 'RIAA Phono Preamplifier',
                    description: 'Equalization for vinyl playback',
                    topics: ['RIAA time constants', 'Cartridge types', 'Gain requirements', 'Noise optimization']
                },
                {
                    id: 6,
                    title: 'Audio Tone Control (Baxandall)',
                    description: 'Classic bass/treble control circuit',
                    topics: ['Baxandall features', 'Symmetrical boost/cut', 'Component selection', 'Active vs passive']
                },
                {
                    id: 7,
                    title: 'Active Crossovers for Speakers',
                    description: 'Multi-way speaker frequency splitting',
                    topics: ['Active vs passive', 'Crossover frequencies', 'Filter slopes', 'Phase alignment']
                },
                {
                    id: 8,
                    title: 'Class AB Power Amplifier Design',
                    description: 'Discrete audio power amplifier design',
                    topics: ['Amplifier classes', 'Bias design', 'Thermal stability', 'Protection circuits']
                },
                {
                    id: 9,
                    title: 'Audio DAC Interface and Filtering',
                    description: 'DAC output stage and I/V conversion',
                    topics: ['DAC specs', 'I/V conversion', 'Reconstruction filtering', 'Digital interface']
                },
                {
                    id: 10,
                    title: 'Volume Control and VCA Circuits',
                    description: 'Analog volume control techniques',
                    topics: ['Human hearing', 'Log potentiometers', 'VCA circuits', 'Remote volume control']
                },
                {
                    id: 11,
                    title: 'Audio Grounding and Shielding',
                    description: 'Eliminating hum and noise in audio systems',
                    topics: ['Noise sources', 'Ground loops', 'Star grounding', 'Cable shielding']
                },
                {
                    id: 12,
                    title: 'Balanced Audio Design',
                    description: 'Differential signaling for noise rejection',
                    topics: ['Balanced advantages', 'XLR interface', 'Instrumentation amplifiers', 'CMRR requirements']
                },
                {
                    id: 13,
                    title: 'Audio Dynamics Processing',
                    description: 'Compressors, limiters, and gates',
                    topics: ['Processor types', 'Attack/release', 'Ratio and threshold', 'Side-chain processing']
                },
                {
                    id: 14,
                    title: 'Audio Measurement and Test',
                    description: 'THD, noise floor, and frequency response',
                    topics: ['Key measurements', 'Test equipment', 'Measurement techniques', 'Standards']
                },
                {
                    id: 15,
                    title: 'Why does an 8 Ω speaker measure 6 Ω?',
                    description: 'Push the cone of a woofer with a current, find its resonance and put it into a box',
                    topics: ['Voice coil and force factor', 'Impedance and resonance', 'Closed box', 'Power, heat and hearing']
                },
                {
                    id: 16,
                    title: 'Why does a crossover for 8 Ω miss with a real speaker?',
                    description: 'Share the music between two speakers with a coil and a capacitor, then repair the filter for a real woofer',
                    topics: ['Passive crossover', 'Speaker as a load', 'Compensation network', 'Heat in the parts']
                },
                {
                    id: 17,
                    title: 'How does a distortion pedal make one note sound like many?',
                    description: 'Clip a guitar signal with diodes, see the new harmonics and listen to them',
                    topics: ['Soft and hard clipping', 'Odd and even harmonics', 'Tone control', 'Power chords']
                }
            ]
        },
        // ========== MODULE 17: Data Conversion Applications ==========
        {
            id: 17,
            title: 'Data Conversion Applications',
            description: 'SAR driver, delta-sigma, DAC reconstruction, references',
            lessons: [
                {
                    id: 1,
                    title: 'DAC Fundamentals',
                    description: 'Resolution, architectures and key DAC specifications',
                    topics: ['LSB = Vref / 2^N', 'Dynamic range', 'DNL and INL', 'DAC architectures']
                },
                {
                    id: 2,
                    title: 'ADC Fundamentals',
                    description: 'Quantization, sampling theory and ADC architectures',
                    topics: ['Quantization step', 'SNR = 6.02N + 1.76 dB', 'Nyquist criterion', 'SAR, sigma-delta, pipeline']
                },
                {
                    id: 3,
                    title: 'Sample and Hold Circuits',
                    description: 'Acquisition, droop, charge injection and aperture jitter',
                    topics: ['Settling to N bits', 'Charge injection', 'Aperture jitter', 'Droop rate']
                },
                {
                    id: 4,
                    title: 'Delta-Sigma (ΣΔ) Conversion',
                    description: 'Noise shaping, oversampling, decimation',
                    topics: ['Oversampling ratio', 'Noise shaping', 'Modulator order', 'Decimation filter']
                },
                {
                    id: 5,
                    title: 'SAR ADC Architecture',
                    description: 'Binary search conversion algorithm',
                    topics: ['SAR characteristics', 'Binary search', 'Sample capacitor', 'Conversion timing']
                },
                {
                    id: 6,
                    title: 'Pipeline ADC Architecture',
                    description: 'High-speed multi-stage conversion',
                    topics: ['Pipeline characteristics', 'Stage residue', 'Digital error correction', 'Latency']
                },
                {
                    id: 7,
                    title: 'DAC Architectures',
                    description: 'R-2R, current steering, and sigma-delta',
                    topics: ['Common architectures', 'R-2R ladder', 'Current steering', 'Oversampling DACs']
                },
                {
                    id: 8,
                    title: 'Voltage References for Data Converters',
                    description: 'Reference selection for ADC/DAC systems',
                    topics: ['Reference types', 'Noise contribution', 'Temperature stability', 'Buffering']
                },
                {
                    id: 9,
                    title: 'Anti-Aliasing and Reconstruction Filters',
                    description: 'Nyquist filtering for sampled systems',
                    topics: ['Aliasing problem', 'Filter requirements', 'Oversampling benefits', 'Digital filtering']
                },
                {
                    id: 10,
                    title: 'Data Converter Specifications',
                    description: 'Understanding ADC/DAC datasheets',
                    topics: ['Static specifications', 'Dynamic specifications', 'DNL/INL', 'SNR/SFDR/ENOB']
                },
                {
                    id: 11,
                    title: 'ADC Driver Circuits',
                    description: 'Op-amp selection and settling for ADC inputs',
                    topics: ['Driver requirements', 'Settling time', 'Kickback absorption', 'Differential drivers']
                },
                {
                    id: 12,
                    title: 'DAC Output Circuits',
                    description: 'I/V conversion and output filtering',
                    topics: ['Output types', 'Transimpedance', 'Settling time', 'Glitch energy']
                },
                {
                    id: 13,
                    title: 'High-Speed Data Converter Considerations',
                    description: 'Layout and clocking for MSPS converters',
                    topics: ['Speed challenges', 'Clock jitter', 'PCB layout', 'Power supply design']
                },
                {
                    id: 14,
                    title: 'Data Converter Applications',
                    description: 'Real-world ADC/DAC system design',
                    topics: ['Precision applications', 'High-speed applications', 'Audio applications', 'Sensor interfaces']
                },
                {
                    id: 15,
                    title: 'Understanding Monotonicity',
                    description: 'What makes a converter monotonic and why it matters for control loops',
                    topics: ['DNL ≥ -1 LSB requirement', 'Control loop instability', 'Missing codes', 'R-2R mismatch effects']
                },
                {
                    id: 16,
                    title: 'DNL, INL, and Missing Codes',
                    description: 'Differential and integral nonlinearity, and how a code goes missing',
                    topics: ['DNL definition and measurement', 'INL as cumulative DNL', 'Histogram testing method', 'MSB sensitivity analysis']
                },
                {
                    id: 17,
                    title: 'Converter Architecture & Monotonicity',
                    description: 'How different converter architectures handle monotonicity',
                    topics: ['Sigma-Delta inherent monotonicity', 'SAR capacitor matching', 'R-2R ladder sensitivity', 'Segmented DAC advantages']
                },
                {
                    id: 18,
                    title: 'Testing and Fixing Monotonicity',
                    description: 'How to find missing codes and backward steps, and what helps',
                    topics: ['Histogram of an ADC', 'Missing codes and backward steps', 'What averaging can hide', 'How to choose a converter']
                },
                {
                    id: 19,
                    title: 'Interview Prep — Data Conversion',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['Where 6.02N + 1.76 comes from', 'Jitter follows input frequency', 'Why Nyquist is not enough', 'A SAR input is a capacitor']
                }
            ]
        },
        // ========== MODULE 18: Sensor Interface ==========
        {
            id: 18,
            title: 'Sensor Interface',
            description: 'Signal conditioning for various sensor types',
            lessons: [
                {
                    id: 1,
                    title: 'IoT Sensor Node (Battery-Powered)',
                    description: '2+ year coin cell life, wake/sleep optimization',
                    topics: ['Sleep current budget', 'Boost converter selection', 'I2C power gating', 'LoRa transient']
                },
                {
                    id: 2,
                    title: 'Automotive 12 V Sensor (EMC Hardened)',
                    description: 'Load dump, cold crank, ISO 7637-2',
                    topics: ['TVS selection', 'Wide-range buck', 'Temperature derating', 'EMC filtering']
                },
                {
                    id: 3,
                    title: 'Precision Temperature Measurement (RTD)',
                    description: 'PT100 interface, 0.1 °C accuracy',
                    topics: ['Excitation current', '4-wire sensing', 'INA gain', 'Error budget']
                },
                {
                    id: 4,
                    title: 'Audio DAC Output Stage',
                    description: 'I2S to line-level, >100 dB SNR',
                    topics: ['Differential to SE', 'Output coupling', 'Op-amp selection', 'Supply filtering']
                },
                {
                    id: 5,
                    title: 'FPGA Power System',
                    description: 'Multi-rail sequencing, transient response',
                    topics: ['Core → Aux → IO sequence', 'Droop during transient', 'Bulk capacitance', 'Monitoring']
                },
                {
                    id: 6,
                    title: 'RTD/Thermocouple Interfaces',
                    description: 'Temperature sensor signal conditioning',
                    topics: ['RTD excitation', 'Cold junction compensation', 'Linearization', 'Noise filtering']
                },
                {
                    id: 7,
                    title: 'Strain Gauge Bridges',
                    description: 'Load cell and pressure sensor interfaces',
                    topics: ['Wheatstone bridge', 'Bridge excitation', 'INA selection', 'Calibration']
                },
                {
                    id: 8,
                    title: 'Capacitive Sensing',
                    description: 'Touch and proximity sensing circuits',
                    topics: ['Self-capacitance', 'Mutual capacitance', 'CDC integration', 'Noise immunity']
                },
                {
                    id: 9,
                    title: 'Hall Effect Sensors',
                    description: 'Current and position sensing',
                    topics: ['Linear vs switch output', 'Current sensing', 'Position encoding', 'Temperature drift']
                },
                {
                    id: 10,
                    title: 'MEMS Sensor Interfaces',
                    description: 'Accelerometer, gyroscope, and pressure sensors',
                    topics: ['SPI/I2C interfaces', 'Bandwidth vs noise', 'Sensor fusion', 'Power management']
                }
            ]
        },
        // ========== MODULE 19: Digital Interface Electrical Design ==========
        {
            id: 19,
            title: 'Digital Interface Electrical Design',
            description: 'Logic levels, level shifting, pull-ups, ESD',
            lessons: [
                {
                    id: 1,
                    title: 'Logic Level Fundamentals',
                    description: 'HC, HCT, LVC, threshold voltages',
                    topics: ['VIH, VIL, VOH, VOL', 'CMOS vs TTL thresholds', '3.3 V/5 V compatibility', 'Noise margin']
                },
                {
                    id: 2,
                    title: 'Level Shifter Circuits',
                    description: '3.3 V ↔ 5 V conversion methods',
                    topics: ['Resistor divider', 'MOSFET bidirectional', 'Dedicated ICs', 'HCT for step-up']
                },
                {
                    id: 3,
                    title: 'Push-Pull vs Open-Drain Outputs',
                    description: 'Rise time, power consumption, I2C example',
                    topics: ['tr ≈ 2.2×R×C', 'Current sink limit', 'Power = V²/R', 'Speed vs power']
                },
                {
                    id: 4,
                    title: 'GPIO Electrical Characteristics',
                    description: 'Drive modes, current limits and input protection',
                    topics: ['Key GPIO specifications', 'Output drive modes', 'Input protection and ESD', 'Current calculation']
                },
                {
                    id: 5,
                    title: 'Input Protection Circuits',
                    description: 'Clamping overvoltage and transients at a digital input',
                    topics: ['Series R + clamp diodes', 'Bidirectional Zener clamp', 'RC filter + clamp', 'Clamp current budget']
                },
                {
                    id: 6,
                    title: 'Schmitt Trigger Inputs',
                    description: 'Hysteresis for slow and noisy edges',
                    topics: ['VT+ / VT- thresholds', 'Hysteresis transfer curve', 'Cleaning slow signals', 'RC relaxation oscillator']
                },
                {
                    id: 7,
                    title: 'Bus Buffers and Drivers',
                    description: 'Fan-out, direction control, and bus contention',
                    topics: ['When a buffer is needed', 'Common buffer families', '74HC245 transceiver', 'Fan-out calculation']
                },
                {
                    id: 8,
                    title: 'Signal Termination',
                    description: 'When a trace becomes a transmission line',
                    topics: ['tr < 2 x tpd rule', 'Series vs parallel vs AC termination', 'Reflections and ringing', 'Impedance matching']
                },
                {
                    id: 9,
                    title: 'Debouncing Techniques',
                    description: 'Getting one clean edge out of a mechanical switch',
                    topics: ['Bounce duration', 'RC + Schmitt debounce', 'Software sampling', 'SR latch debounce']
                },
                {
                    id: 10,
                    title: 'Optocouplers and Isolation',
                    description: 'Galvanic isolation for digital signals',
                    topics: ['Why isolate', 'LED + phototransistor structure', 'CTR and drive current', 'Speed limits and alternatives']
                },
                {
                    id: 11,
                    title: 'Design: Driving a Higher Voltage from a Lower One',
                    description: 'Six standard answers, the one that fits, and what breaks when the input is wrong',
                    topics: ['Where is the load return', 'VGS is source-referred', 'Voltage problem vs current problem', 'Size the series R for the fault']
                }
            ]
        },
        // ========== MODULE 20: Communication Protocols - Electrical Level ==========
        {
            id: 20,
            title: 'Communication Protocols - Electrical Level',
            description: 'I2C, SPI, UART, USB electrical design',
            lessons: [
                {
                    id: 1,
                    title: 'I2C Physical Layer & Analog Challenges',
                    description: 'Pull-up sizing, rise time, bus capacitance',
                    topics: ['Standard/Fast/Fast+ Mode', 'Rp calculation', 'Multi-master', 'Repeaters']
                },
                {
                    id: 2,
                    title: 'SPI Signal Integrity',
                    description: 'CPOL/CPHA modes, timing, termination',
                    topics: ['Mode 0/1/2/3', 'Setup/hold time', 'Clock frequency limits', 'Series termination']
                },
                {
                    id: 3,
                    title: 'UART / RS-232 Electrical Design',
                    description: 'TTL vs RS-232 levels, MAX232',
                    topics: ['Voltage levels', 'Inversion', 'Baud rate timing', 'Error sources']
                },
                {
                    id: 4,
                    title: 'Analog Signal Conditioning for ADCs',
                    description: 'Gain, level shift and anti-alias filtering ahead of an ADC',
                    topics: ['Filling the ADC range', 'Anti-alias filter', 'Input clamping', 'Level shift for bipolar signals']
                },
                {
                    id: 5,
                    title: 'RS-485 Differential Signaling',
                    description: 'Half-duplex multi-drop networks, termination, failsafe biasing',
                    topics: ['Differential receivers', 'Termination networks', 'Failsafe biasing', 'Multi-drop topology']
                },
                {
                    id: 6,
                    title: 'CAN Bus Physical Layer',
                    description: 'Dominant/recessive states, transceiver design, fault tolerance',
                    topics: ['CAN_H/CAN_L signals', 'Transceiver selection', 'Split termination', 'Fault protection']
                },
                {
                    id: 7,
                    title: 'I2C Repeaters and Buffers',
                    description: 'Extending bus capacitance limits, level translation, hot-swap',
                    topics: ['Bus capacitance limits', 'Bidirectional buffers', 'Level translation', 'Rise time acceleration']
                },
                {
                    id: 8,
                    title: 'SPI Daisy Chaining',
                    description: 'Multi-device topologies, timing considerations, signal integrity',
                    topics: ['Ring topology', 'Star topology', 'Cascaded vs parallel', 'Signal propagation delay']
                },
                {
                    id: 9,
                    title: 'LVDS High-Speed Signaling',
                    description: 'Low-voltage differential signaling for high-speed data',
                    topics: ['3.5 mA current mode', '100 Ω termination', 'Common-mode range', 'EMI advantages']
                },
                {
                    id: 10,
                    title: 'Protocol Debug Techniques',
                    description: 'Using oscilloscopes and analyzers for communication debugging',
                    topics: ['I2C/SPI decoding', 'Eye diagram analysis', 'Protocol violations', 'Common failure modes']
                },
                {
                    id: 11,
                    title: 'SPMI, I3C and Bus Ownership',
                    description: 'Driver ownership, PMIC interfaces, turnaround and power-state debugging',
                    topics: ['SPMI implementation', 'I3C drive modes', 'Bus ownership', 'Reset and sequencing']
                },
                {
                    id: 12,
                    title: 'Bus Contention and Three-Level Waveforms',
                    description: 'LTspice evidence for opposing drivers, open-drain sharing and Hi-Z',
                    topics: ['Contention current', 'Three voltage plateaus', 'Buffer offset', 'LTspice data']
                },
                {
                    id: 13,
                    title: 'Negative Excursions and Protocol Fault Isolation',
                    description: 'Investigating negative pin voltage with simulations and probe evidence',
                    topics: ['Negative undershoot', 'Ground reference', 'I2C recovery', 'Measurement limits']
                },
                {
                    id: 14,
                    title: 'Which serial bus fits the job? A map of eight buses',
                    description: 'Compare eight buses by their wires, clock and drivers, and choose one for a job',
                    topics: ['Push-pull and open drain', 'Clock and select wires', 'Choosing a bus', 'Hexadecimal bytes']
                },
                {
                    id: 15,
                    title: 'UART: how does a byte cross a wire that has no clock?',
                    description: 'Step through one frame, find the clock limit and decode a captured byte',
                    topics: ['Start and stop bit', 'Baud rate', 'Clock tolerance', 'Parity']
                },
                {
                    id: 16,
                    title: 'SPI: what happens on the four wires during one transfer?',
                    description: 'Watch two shift registers swap bits, then read a flash chip, an ADC and a game controller',
                    topics: ['Shift registers', 'Clock modes', 'Chip select', 'Flash ID']
                },
                {
                    id: 17,
                    title: 'I2C: who holds the wire during each of the nine clocks?',
                    description: 'Follow a temperature reading and see which chip pulls each wire low',
                    topics: ['START and STOP', 'Acknowledge', 'Repeated START', 'Arbitration']
                },
                {
                    id: 18,
                    title: 'SWD: what happens during the 46 clocks of one read?',
                    description: 'Follow a debug probe as it reads the ID code of a microcontroller over two wires',
                    topics: ['Request and ACK', 'Turnaround', 'Parity', 'Read-out protection']
                },
                {
                    id: 19,
                    title: 'JTAG: how does one wire steer a chip to its ID code?',
                    description: 'Walk through the 16 states of the TAP and read an ID code out of a chain',
                    topics: ['TAP states', 'ID code', 'Instructions', 'Chain and BYPASS']
                },
                {
                    id: 20,
                    title: 'CAN: how do many nodes share two wires without a master?',
                    description: 'Follow one frame bit by bit, let two nodes start together and see what a missing answer looks like',
                    topics: ['Frame', 'Bit stuffing', 'Arbitration', 'Error flags']
                },
                {
                    id: 21,
                    title: 'I3C: what changed on the two wires of I2C?',
                    description: 'Watch SDA switch between two modes, let two targets compete for an address and read a recording',
                    topics: ['Push-pull and open drain', 'T bit', 'Dynamic address', 'In-band interrupt']
                },
                {
                    id: 22,
                    title: 'SPMI: how does a processor command its power chip?',
                    description: 'Follow a register write bit by bit, flip one bit and see why a missing answer reads as 0',
                    topics: ['Command frame', 'Parity', 'Bus park', 'ACK and NACK']
                }
            ]
        },
        // ========== MODULE 21: RF Analog ==========
        {
            id: 21,
            title: 'RF Analog',
            description: 'Radio frequency analog circuit design',
            lessons: [
                {
                    id: 1,
                    title: 'Matching Networks',
                    description: 'Impedance matching for RF circuits',
                    topics: ['L-network design', 'Pi and T networks', 'Smith chart', 'Bandwidth considerations']
                },
                {
                    id: 2,
                    title: 'Low Noise Amplifiers',
                    description: 'LNA design for receiver front-ends',
                    topics: ['Noise figure', 'Input matching', 'Gain and linearity', 'Stability circles']
                },
                {
                    id: 3,
                    title: 'Power Amplifiers',
                    description: 'PA design for transmitters',
                    topics: ['Class A/B/C operation', 'Efficiency vs linearity', 'Load pull', 'Thermal management']
                },
                {
                    id: 4,
                    title: 'Mixers and Frequency Conversion',
                    description: 'Up/down conversion circuits',
                    topics: ['Diode mixers', 'Gilbert cell', 'Conversion gain', 'Spurious products']
                },
                {
                    id: 5,
                    title: 'RF Filter Design',
                    description: 'Bandpass and bandstop filters for RF',
                    topics: ['LC tank circuits', 'Crystal filters', 'SAW filters', 'Filter synthesis']
                },
                {
                    id: 6,
                    title: 'Transmission Lines and S-Parameters',
                    description: 'When a wire stops being a wire, and the language RF is written in',
                    topics: ['Wavelength and the lambda/10 rule', 'Characteristic impedance', 'VSWR, return loss, mismatch loss', 'S-parameters', 'Quarter-wave transformers']
                },
                {
                    id: 7,
                    title: 'Noise Figure, the Cascade and Receiver Sensitivity',
                    description: 'Where the noise comes from, how it accumulates, and what range it buys',
                    topics: ['kTB and the -174 dBm/Hz floor', 'Noise figure, factor, temperature', 'The Friis cascade', 'Sensitivity', 'Link budget']
                },
                {
                    id: 8,
                    title: 'Linearity: Compression, IP3 and Intermodulation',
                    description: 'Why the LAST stage decides linearity when the FIRST decides noise',
                    topics: ['Where the products come from', 'P1dB and IP3', 'The cascade, backwards from Friis', 'SFDR', 'Blocking and spectral regrowth']
                },
                {
                    id: 9,
                    title: 'Oscillators and Phase Noise',
                    description: 'Leeson, loaded Q, and why a noisy LO ruins a receiver it never tunes to',
                    topics: ['Leeson equation and its three regions', 'Loaded Q enters squared', 'Reciprocal mixing', 'Crystals and the five-times rule', 'Phase noise to jitter']
                },
                {
                    id: 10,
                    title: 'Receiver and Transmitter Architectures',
                    description: 'Superhet, zero-IF, low-IF and direct sampling - which hard problem you prefer',
                    topics: ['The image and frequency planning', 'DC offset, 1/f and IIP2', 'I/Q imbalance and image rejection', 'LO pulling', 'What changed in industry']
                },
                {
                    id: 11,
                    title: 'Antennas, and the Board They Sit On',
                    description: 'Why the ground plane is the antenna, and the bound that says small cannot be broadband',
                    topics: ['Radiation resistance and efficiency', 'The Chu limit', 'Chip vs IFA vs whip', 'Everything that detunes it', 'Tuning in the real product']
                },
                {
                    id: 12,
                    title: 'Modern Power Amplifiers: Doherty, Envelope Tracking and DPD',
                    description: 'Three different attacks on the same number: efficiency at backoff',
                    topics: ['Why backoff costs so much', 'Doherty load modulation', 'Envelope tracking', 'Digital predistortion', 'GaN, LDMOS and what changed']
                },
                {
                    id: 13,
                    title: 'How much fits through one channel?',
                    description: 'Compare a constellation with the Shannon limit, then share the channel between users',
                    topics: ['QAM and symbol errors', 'Shannon limit', 'FDM, TDM and CDM', 'Erlang B traffic']
                },
                {
                    id: 14,
                    title: 'How far can a fiber carry your data?',
                    description: 'Check a fiber link for loss, pulse spread and too much light',
                    topics: ['Loss budget', 'Chromatic dispersion', 'Receiver overload', 'Multimode and single-mode']
                },
                {
                    id: 15,
                    title: 'How close is too close to an antenna?',
                    description: 'Compare the power density near an antenna with the public and worker limits',
                    topics: ['Power density', 'Exposure limits', 'Several antennas', 'SAR']
                },
                {
                    id: 16,
                    title: 'Why does a 15 kHz song need a 200 kHz channel?',
                    description: 'Find the bandwidth of an FM signal from its deviation and check that it fits the channel',
                    topics: ['Frequency modulation', 'Peak deviation', 'Carson’s rule', 'Phase modulation']
                },
                {
                    id: 17,
                    title: 'The Single-Tuned Amplifier',
                    description: 'Amplify one narrow band with a transistor and an LC tank, and choose the coil, the capacitor and the tap',
                    topics: ['LC tank as a load', 'Bandwidth and loaded Q', 'Tapped coil', 'Cascode']
                },
                {
                    id: 18,
                    title: 'How can one cheap stick receive so many kinds of radio?',
                    description: 'See how software-defined radio (SDR) gets AM, FM and a whole slice of the band from two numbers, I and Q',
                    topics: ['I and Q', 'Signals below the oscillator', 'AM and FM in a program', 'Aliasing of I and Q', '8-bit noise']
                }
            ]
        },
        // ========== MODULE 22: EMI/EMC Design ==========
        {
            id: 22,
            title: 'EMI/EMC Design',
            description: 'Electromagnetic compatibility and interference control',
            lessons: [
                {
                    id: 1,
                    title: 'Shielding Effectiveness',
                    description: 'Enclosure shielding design and analysis',
                    topics: ['Shielding materials', 'Aperture effects', 'Gaskets and seams', 'Cable penetrations']
                },
                {
                    id: 2,
                    title: 'PCB Layout for EMC',
                    description: 'Board-level EMC design techniques',
                    topics: ['Return current paths', 'Split planes', 'Component placement', 'High-speed routing']
                },
                {
                    id: 3,
                    title: 'Common-Mode Chokes',
                    description: 'CM filter design for power and signal lines',
                    topics: ['Choke impedance', 'Saturation current', 'Differential-mode rejection', 'Material selection']
                },
                {
                    id: 4,
                    title: 'Surge Protection',
                    description: 'Transient voltage suppression design',
                    topics: ['MOV characteristics', 'TVS diodes', 'GDT devices', 'Coordination']
                },
                {
                    id: 5,
                    title: 'Conducted Emissions',
                    description: 'Measuring and reducing conducted EMI',
                    topics: ['LISN measurement', 'CM/DM separation', 'Filter design', 'CISPR limits']
                },
                {
                    id: 6,
                    title: 'Radiated Emissions',
                    description: 'Controlling radiated EMI from circuits',
                    topics: ['Antenna mechanisms', 'Cable radiation', 'Clock harmonics', 'Spread spectrum']
                }
            ]
        },
        // ========== MODULE 23: Real-World Scenarios ==========
        {
            id: 23,
            title: 'Real-World Scenarios',
            description: 'Complete application-focused design scenarios',
            lessons: [
                {
                    id: 1,
                    title: 'Multi-Rail Power Sequencing',
                    description: 'FPGA/SoC requirements, RC delay, sequencer ICs',
                    topics: ['Monotonic rise', 'Ramp rate', 'Tracking', 'Cascade enable']
                },
                {
                    id: 2,
                    title: 'Load Switches & Discharge Control',
                    description: 'Quick output discharge, slew rate, inrush',
                    topics: ['QOD feature', 'CT pin timing', 'Reverse blocking', 'Power state transitions']
                },
                {
                    id: 3,
                    title: 'Supervisory & Reset Circuits',
                    description: 'POR, brownout, watchdog timer',
                    topics: ['Threshold voltage', 'Hysteresis', 'Reset delay', 'Supervisor IC selection']
                },
                {
                    id: 4,
                    title: 'Industrial Sensor Interface',
                    description: 'Robust sensor conditioning for factory environments',
                    topics: ['4-20 mA loop', 'Isolation requirements', 'EMC protection', 'Long cable runs']
                },
                {
                    id: 5,
                    title: 'Automotive Power System',
                    description: 'Surviving load dump and cold crank conditions',
                    topics: ['ISO 7637-2', 'Load dump protection', 'Cold crank', 'Wide input range']
                },
                {
                    id: 6,
                    title: 'Medical Instrumentation',
                    description: 'Patient safety and precision measurement',
                    topics: ['IEC 60601', 'Leakage current', 'Isolation barriers', 'Low-noise design']
                },
                {
                    id: 7,
                    title: 'Case Study: Battery-Powered IoT Sensor Node',
                    description: 'Battery-powered wireless sensor node design',
                    topics: ['Power budget', 'Sleep modes', 'Wireless optimization', 'Energy harvesting']
                },
                {
                    id: 8,
                    title: 'Audio Equipment Repair',
                    description: 'Diagnosing and fixing common audio circuit faults',
                    topics: ['Hum and noise', 'Distortion sources', 'DC offset', 'Bias problems']
                },
                {
                    id: 9,
                    title: 'Power Supply Failure Analysis',
                    description: 'Root cause analysis for power supply failures',
                    topics: ['Component stress', 'Thermal failures', 'Capacitor aging', 'MOSFET failures']
                },
                {
                    id: 10,
                    title: 'RF Interference Investigation',
                    description: 'Finding and fixing EMI/RFI problems in the field',
                    topics: ['Spectrum analysis', 'Near-field probing', 'Shield effectiveness', 'Filter retrofit']
                }
            ]
        },
        // ========== MODULE 24: Troubleshooting & Debug ==========
        {
            id: 24,
            title: 'Troubleshooting & Debug',
            description: 'Systematic debugging techniques for analog circuits',
            lessons: [
                {
                    id: 1,
                    title: 'Reverse Polarity Protection',
                    description: 'Diode, P-FET, ideal diode controller',
                    topics: ['Voltage drop comparison', 'P-FET circuit', 'Gate protection', 'Efficiency']
                },
                {
                    id: 2,
                    title: 'Overvoltage & Crowbar Protection',
                    description: 'TVS selection, clamp vs crowbar',
                    topics: ['VRWM, VBR, Vc specs', 'Unidirectional vs bidirectional', 'SCR crowbar', 'Layout']
                },
                {
                    id: 3,
                    title: 'Hot-Swap & Inrush Limiting',
                    description: 'Soft-start, current limit, SOA timer',
                    topics: ['Inrush control', 'Sense resistor', 'Power-good output', 'Backplane design']
                },
                {
                    id: 4,
                    title: 'Power Supply Debugging',
                    description: 'Systematic approach to power supply problems',
                    topics: ['No output diagnosis', 'Regulation problems', 'Ripple analysis', 'Efficiency issues']
                },
                {
                    id: 5,
                    title: 'Oscillation Problems',
                    description: 'Finding and fixing unwanted oscillations',
                    topics: ['Op-amp instability', 'Power supply oscillation', 'Parasitic oscillations', 'Snubber design']
                },
                {
                    id: 6,
                    title: 'Ground Loop Issues',
                    description: 'Identifying and eliminating ground loops',
                    topics: ['Ground loop symptoms', 'Star grounding', 'Isolation techniques', 'Differential signaling']
                },
                {
                    id: 7,
                    title: 'Thermal Problems',
                    description: 'Diagnosing temperature-related failures',
                    topics: ['Thermal runaway', 'Cold start issues', 'Parameter drift', 'Thermal imaging']
                },
                {
                    id: 8,
                    title: 'EMI/RFI Debugging',
                    description: 'Finding sources of electromagnetic interference',
                    topics: ['Near-field probing', 'Spectrum analysis', 'Common-mode currents', 'Shield grounding']
                },
                {
                    id: 9,
                    title: 'Signal Integrity Issues',
                    description: 'High-speed signal quality problems',
                    topics: ['Reflections', 'Crosstalk', 'Ground bounce', 'Rise time degradation']
                },
                {
                    id: 10,
                    title: 'Systematic Debug Methodology',
                    description: 'Structured approach to finding root causes',
                    topics: ['Divide and conquer', 'Substitution method', 'Stress testing', 'Documentation']
                },
                {
                    id: 11,
                    title: 'Oscilloscope Techniques for Analog Debug',
                    description: 'Getting a measurement you can trust before you trust it',
                    topics: ['Probe compensation', 'Ground spring', 'Bandwidth vs rise time', 'What the probe adds']
                },
                {
                    id: 12,
                    title: 'Power Supply Debugging: Measurement and Common Faults',
                    description: 'Measurement setup first, then the faults it reveals',
                    topics: ['Where to probe', 'Ripple vs noise', 'Load-step response', 'Common failure signatures']
                },
                {
                    id: 13,
                    title: 'Signal Integrity Debugging: Measurement and Fixes',
                    description: 'Seeing reflections and crosstalk honestly, then removing them',
                    topics: ['Reflection signatures', 'Crosstalk', 'Return path breaks', 'Termination fixes']
                },
                {
                    id: 14,
                    title: 'Debug Decision Trees and Test-Point Strategy',
                    description: 'A repeatable procedure, and designing the board so it can be debugged',
                    topics: ['Decision trees', 'Test point placement', 'Design for debug', 'Common mistakes']
                },
                {
                    id: 15,
                    title: 'The yield dropped. Is it the boards or the tester?',
                    description: 'Group a verdict log by lot, fixture and test order in Python to separate board failures from drifting test equipment',
                    topics: ['Grouping by lot and fixture', 'Trend in test order', 'Fixture drift diagnosis', 'Retest confirmation and containment']
                }
            ]
        },
        // ========== MODULE 25: Real-World System Design ==========
        {
            id: 25,
            title: 'Real-World System Design',
            description: 'Complete practical designs for laptops, phones, and consumer electronics',
            lessons: [
                {
                    id: 1,
                    title: 'Complete Audio Subsystem Design',
                    description: 'Complete audio subsystem: headphone amp, MEMS mic, Class-D speaker driver',
                    topics: ['Capless headphone output', 'PDM microphone interface', 'Class-D EMI filtering', 'Audio codec integration']
                },
                {
                    id: 2,
                    title: 'Battery Management System',
                    description: 'Complete BMS design: CC-CV charging, protection, fuel gauge',
                    topics: ['CC-CV charging profile', 'Cell protection IC', 'Coulomb counting SOC', 'Multi-cell balancing']
                },
                {
                    id: 3,
                    title: 'USB-C Power Delivery',
                    description: 'USB PD sink design: CC detection, negotiation, buck-boost charger',
                    topics: ['CC pull-down resistors', 'PD voltage negotiation', 'Buck-boost topology selection', 'VBUS protection']
                },
                {
                    id: 4,
                    title: 'Current Sensing Applications',
                    description: 'High-side and low-side sensing for motor control and power monitoring',
                    topics: ['Shunt resistor selection', 'Current sense amplifier', 'Bidirectional sensing', 'Power measurement']
                },
                {
                    id: 5,
                    title: 'Laptop Power Architecture',
                    description: 'Multi-rail power system: 19 V input, sequencing, efficiency',
                    topics: ['System voltage selection', 'Buck converter cascade', 'Power sequencing', 'Thermal management']
                },
                {
                    id: 6,
                    title: 'BLDC Motor Driver Design',
                    description: 'Three-phase inverter with gate drive and current sensing',
                    topics: ['Three-phase inverter', 'Bootstrap gate drive', 'FOC vs six-step', 'MOSFET loss calculation']
                },
                {
                    id: 7,
                    title: 'LED Driver Design',
                    description: 'Constant current LED drivers for various applications',
                    topics: ['Buck/boost/buck-boost topology', 'Current sensing', 'PWM dimming', 'Automotive LED drivers']
                },
                {
                    id: 8,
                    title: 'Sensor Interface Design',
                    description: 'RTD, thermocouple, strain gauge, and load cell interfaces',
                    topics: ['4-wire RTD measurement', 'Thermocouple CJC', 'Wheatstone bridge', 'Instrumentation amplifier']
                },
                {
                    id: 9,
                    title: 'Power-over-Ethernet Design',
                    description: 'IEEE 802.3af/at/bt powered device design',
                    topics: ['PD detection signature', 'Classification', 'Power budget', 'Isolation requirements']
                },
                {
                    id: 10,
                    title: 'Wireless Charging (Qi) Design',
                    description: 'Inductive power transfer for portable devices',
                    topics: ['Resonant tank design', 'TX/RX coil coupling', 'FOD detection', 'Communication protocol']
                },
                {
                    id: 11,
                    title: 'Solar MPPT Charge Controller',
                    description: 'Maximum power point tracking for solar panels',
                    topics: ['P&O algorithm', 'I-V curves', 'Power stage design', 'Battery charging profiles']
                },
                {
                    id: 12,
                    title: 'Industrial 4-20 mA Current Loop',
                    description: 'Robust process control signaling',
                    topics: ['Loop power budget', '2-wire transmitter', 'HART protocol', 'Intrinsic safety']
                },
                {
                    id: 13,
                    title: 'Automotive 48 V Mild Hybrid',
                    description: 'Dual-voltage 48 V/12 V architecture',
                    topics: ['LV 148 standard', 'DC-DC converter', 'BSG inverter', '48 V battery pack']
                },
                {
                    id: 14,
                    title: 'Understanding ESD Threats',
                    description: 'System-level electrostatic discharge protection',
                    topics: ['TVS selection', 'Layout guidelines', 'IEC 61000-4-2', 'Protection coordination']
                },
                {
                    id: 15,
                    title: 'Precision Data Acquisition',
                    description: 'High-resolution measurement systems',
                    topics: ['Noise budget', 'ADC selection', 'Voltage reference', 'Anti-aliasing filter']
                },
                {
                    id: 16,
                    title: 'DC-DC Converter Loop Compensation',
                    description: 'Stability analysis and Type II/III compensator design',
                    topics: ['Control loop fundamentals', 'Power stage transfer function', 'Type II vs Type III compensation', 'Phase margin and crossover frequency']
                },
                {
                    id: 17,
                    title: 'Flyback Converter & Transformer Design',
                    description: 'Isolated power supply design with coupled inductor transformers',
                    topics: ['DCM vs CCM operation', 'Transformer sizing', 'Snubber design', 'Leakage inductance management']
                },
                {
                    id: 18,
                    title: 'Hot-Swap & Inrush Current Control',
                    description: 'Safe board insertion in live systems',
                    topics: ['MOSFET SOA analysis', 'Soft-start timing', 'Current limiting', 'Circuit breaker design']
                },
                {
                    id: 19,
                    title: 'EMI/EMC Filter Design',
                    description: 'Conducted and radiated emissions compliance',
                    topics: ['Common-mode vs differential-mode', 'LC filter design', 'Y-cap and X-cap selection', 'Regulatory standards']
                },
                {
                    id: 20,
                    title: 'Thermal Management for Power Electronics',
                    description: 'Heat dissipation and junction temperature control',
                    topics: ['Thermal resistance network', 'Heatsink selection', 'Thermal interface materials', 'PCB thermal vias']
                },
                {
                    id: 21,
                    title: 'RS-485/CAN Bus Physical Layer',
                    description: 'Industrial communication interface design',
                    topics: ['Differential signaling', 'Termination and biasing', 'Transceiver selection', 'Protection circuits']
                },
                {
                    id: 22,
                    title: 'PLL & Clock Generation',
                    description: 'Frequency synthesis and jitter control',
                    topics: ['PLL architecture', 'Loop filter design', 'Phase noise and jitter', 'Clock distribution']
                },
                {
                    id: 23,
                    title: 'Gate Driver Design',
                    description: 'MOSFET and IGBT gate drive circuits',
                    topics: ['Bootstrap drivers', 'Isolated gate drivers', 'Dead-time control', 'dV/dt immunity']
                },
                {
                    id: 24,
                    title: 'Power Factor Correction (PFC)',
                    description: 'Active PFC boost converter design',
                    topics: ['PF fundamentals', 'Boost PFC topology', 'CCM vs CrCM operation', 'IEC 61000-3-2 compliance']
                },
                {
                    id: 25,
                    title: 'Medical Analog Front-End (ECG/PPG)',
                    description: 'Biopotential signal acquisition circuits',
                    topics: ['Instrumentation amplifier design', 'Right leg drive', 'CMRR requirements', 'Patient safety']
                }
            ]
        },
        // ========== MODULE 26: Complex Real-World Projects ==========
        {
            id: 26,
            title: 'Complex Real-World Projects',
            description: 'Complete system-level designs integrating multiple analog subsystems',
            lessons: [
                {
                    id: 1,
                    title: 'BLDC Motor Driver',
                    description: 'Three-phase inverter design with bootstrap gate drivers and current sensing',
                    topics: ['Six-step commutation', 'Bootstrap gate driver design', 'Dead-time control', 'Current sense amplifier']
                },
                {
                    id: 2,
                    title: 'LED Backlight Driver',
                    description: 'High-efficiency boost converter for LCD/OLED backlight with dimming control',
                    topics: ['Boost topology for LED strings', 'Constant current regulation', 'PWM vs analog dimming', 'Multi-string current matching']
                },
                {
                    id: 3,
                    title: 'Capacitive Touch Sensing',
                    description: 'Analog front-end design for reliable touch detection',
                    topics: ['Self vs mutual capacitance', 'Charge transfer measurement', 'AFE design with CDC', 'Noise rejection techniques']
                },
                {
                    id: 4,
                    title: 'Temperature Sensing Interfaces',
                    description: 'RTD, thermistor, and thermocouple signal conditioning',
                    topics: ['RTD 2/3/4-wire configurations', 'NTC thermistor linearization', 'Thermocouple cold junction compensation', 'Sensor IC integration']
                },
                {
                    id: 5,
                    title: 'Industrial 4-20 mA Loop Design',
                    description: 'Current loop transmitters and receivers for industrial sensing',
                    topics: ['Loop topology and power budget', '2-wire vs 4-wire transmitters', 'Receiver with sense resistor', 'Loop protection and isolation']
                },
                {
                    id: 6,
                    title: 'High-Precision DAQ System',
                    description: 'Complete data acquisition system with error budget analysis',
                    topics: ['Error budget', 'Noise analysis', 'Grounding strategy', 'Anti-aliasing filter']
                },
                {
                    id: 7,
                    title: 'Battery-Powered IoT Sensor',
                    description: 'Ultra-low power wireless sensor design',
                    topics: ['Power budget', 'Duty cycle optimization', 'Wireless efficiency', 'Energy harvesting']
                },
                {
                    id: 8,
                    title: 'Motor Control System',
                    description: 'Complete FOC motor drive with current sensing',
                    topics: ['3-phase inverter', 'Current sensing', 'FOC implementation', 'PI control tuning']
                },
                {
                    id: 9,
                    title: 'Audio Amplifier Design',
                    description: 'Class AB power amplifier with thermal management',
                    topics: ['THD analysis', 'Bias design', 'Frequency response', 'Thermal design']
                },
                {
                    id: 10,
                    title: 'Power Supply with PFC',
                    description: 'Complete PFC power supply with LLC converter',
                    topics: ['Boost PFC stage', 'LLC resonant converter', 'Control loops', 'Efficiency optimization']
                }
            ]
        },
        // ========== MODULE 27: Power Systems & the Grid (ERCOT / AEP) ==========
        {
            id: 27,
            title: 'Power Systems & the Grid (ERCOT / AEP)',
            description: 'Undergraduate power systems plus the operating reality of the Texas grid and a large US utility',
            lessons: [
                {
                    // Lesson zero, and numbered that way on purpose: it is the
                    // refresher the other eighteen assume you already have.
                    // Everything after this one is quoted in MW, MVAR and MVA
                    // without pausing to say what they are.
                    id: 0,
                    title: 'AC Power: RMS, Phasors and the Power Triangle',
                    description: 'The vocabulary the rest of this module is written in',
                    topics: ['RMS and true RMS', 'Phasors and jwL', 'P, Q, S and power factor', 'Power factor correction', 'Why sqrt(3)']
                },
                {
                    id: 1,
                    title: 'Three-Phase Power and the Per-Unit System',
                    description: 'The language every other power-systems number is quoted in',
                    topics: ['S = sqrt(3) V_LL I_L', 'Zbase = kV^2/MVA', 'Base changing', 'Fault duty in MVA']
                },
                {
                    id: 2,
                    title: 'Transmission Lines, SIL and Loadability',
                    description: 'Short/medium/long models, surge impedance loading, the St. Clair curve',
                    topics: ['ABCD parameters', 'SIL = kV^2/Zc', 'Ferranti effect', 'Thermal vs voltage vs stability limits']
                },
                {
                    id: 3,
                    title: 'Power Transformers, Impedance and Fault Duty',
                    description: 'Why %Z sets the fault current for everything downstream',
                    topics: ['Z_ohm = %Z x kV^2/MVA', 'Vector groups and the 30 degree shift', 'Inrush and 2nd harmonic', 'Loss of life']
                },
                {
                    id: 4,
                    title: 'Symmetrical Components and Fault Analysis',
                    description: 'Decomposing unbalanced faults into three solvable networks',
                    topics: ['Fortescue transform', 'Sequence network connections', 'SLG vs 3-phase magnitude', 'Inverter fault contribution']
                },
                {
                    id: 5,
                    title: 'Power Flow and the Power-Angle Equation',
                    description: 'P by angle, Q by magnitude, and the stability limit at 90 degrees',
                    topics: ['P = (V1 V2/X) sin(delta)', 'Newton-Raphson and bus types', 'Reactive control devices', 'ERCOT voltage limits']
                },
                {
                    id: 6,
                    title: 'Generators, Inertia and the Swing Equation',
                    description: 'Why frequency falls at the rate it does, and what inertia has to do with it',
                    topics: ['H in seconds', 'RoCoF = f0 dP / 2H', 'Equal-area criterion', 'Critical clearing time']
                },
                {
                    id: 7,
                    title: 'Overcurrent Protection and Coordination',
                    description: 'ANSI 50/51, inverse curves, and the coordination time interval',
                    topics: ['IEEE C37.112 curves', 'Pickup and time dial', 'CTI 0.25-0.40 s', 'Cold-load pickup']
                },
                {
                    id: 8,
                    title: 'Distance, Differential and Breaker-Failure Protection',
                    description: 'Transmission protection that does not depend on source strength',
                    topics: ['Zone 1/2/3 reach', 'POTT vs DCB', 'Percentage restraint', '50BF timing']
                },
                {
                    id: 9,
                    title: 'Substation Engineering',
                    description: 'Bus layouts, breakers, instrument transformers, grounding and BIL',
                    topics: ['Ring bus and breaker-and-a-half', 'CT class C800', 'IEEE 80 step and touch', 'Insulation coordination']
                },
                {
                    id: 10,
                    title: 'Distribution Engineering and Reliability',
                    description: 'Feeders, regulation on the 120 V base, and SAIDI/SAIFI',
                    topics: ['Radial vs loop vs network', 'LTC bandwidth and time delay', 'Fuse saving vs blowing', 'IEEE 1366 indices']
                },
                {
                    id: 11,
                    title: 'ERCOT: An Islanded Grid and Its Market',
                    description: 'DC ties, nodal pricing, reserve demand curves and connect-and-manage interconnection',
                    topics: ['Why not FERC-jurisdictional', 'LMP = energy + congestion', 'ELCC vs nameplate', 'Interconnection queue']
                },
                {
                    id: 12,
                    title: 'ERCOT Operations and Winter Storm Uri',
                    description: 'Reserves, EEA escalation, UFLS, and the February 2021 timeline',
                    topics: ['EEA1/2/3 triggers', 'UFLS: five stages, 59.3 to 58.5 Hz', 'The 4m23s / 9-minute margin', 'Gas-electric feedback loop']
                },
                {
                    id: 13,
                    title: 'AEP: 765 kV and the Texas TDU Model',
                    description: 'A utility across three RTOs, and what a wires-only company is',
                    topics: ['Circuit-miles by voltage class', 'Why 765 kV', 'Seven operating companies', 'TDU / REP / ERCOT split']
                },
                {
                    id: 14,
                    title: 'Field Safety and Practice',
                    description: 'Approach distances, arc flash, clearances and what goes wrong',
                    topics: ['OSHA approach distances', 'Choosing arc-rated PPE', 'Lock, test, then ground', 'Induced voltage and backfeed']
                },
                {
                    id: 15,
                    title: 'Conductor Selection and Ampacity',
                    description: 'Why ampacity is a temperature you agree to, not a number on the wire',
                    topics: ['ACSR/AAC/ACSS/ACCC families', 'IEEE 738 heat balance', 'Bird-named conductor tables', 'Bundling and corona']
                },
                {
                    id: 16,
                    title: 'Sag, Tension and Clearance',
                    description: 'The catenary that decides structure height, span length and cost',
                    topics: ['S = wL^2/8T', 'NESC tension limits', 'Ruling span', 'Clearance at max operating temperature']
                },
                {
                    id: 17,
                    title: 'Line Impedance, Structures and Insulation',
                    description: 'How tower geometry becomes R, X and B',
                    topics: ['GMD and GMR', 'X = 0.2794 log(GMD/GMR)', 'Phase configurations and transposition', 'Insulator strings, shielding, footing resistance']
                },
                {
                    id: 18,
                    title: 'Specifying a Transmission Line End to End',
                    description: 'One worked project from brief to spec sheet',
                    topics: ['N-1 sizes the conductor', 'Span versus structure-height trade', 'Loss economics', 'The line spec sheet']
                },
                {
                    id: 19,
                    title: 'Measuring Safely: CAT Ratings and Seeing This Without Touching Mains',
                    description: 'Why the category matters more than the voltage, and six ways to verify all of this at zero risk',
                    topics: ['IEC 61010 measurement categories', 'Source impedance is the hazard', 'Never float a scope', 'Six mains-free alternatives', 'NFPA 70E, IEEE 1584, OSHA 1910.269']
                },
                {
                    id: 20,
                    title: 'Interview Prep — Power Systems',
                    description: 'The whole module as it gets asked on a whiteboard',
                    topics: ['%Z is the fault current', 'P with angle, Q with magnitude', 'Why 765 kV, with numbers', 'What limits a line']
                },
                {
                    id: 21,
                    title: 'How the Power Grid Works in Texas',
                    description: 'Follow a neighborhood from a Texas substation to a meter and replay a feeder fault',
                    topics: ['ERCOT and AEP Texas', 'Transmission planning and N−1', 'Protection and control', 'SCADA and distribution automation']
                },
                {
                    id: 22,
                    title: 'Transmission planning under NERC and ERCOT standards',
                    description: 'Review a 138 kV outage, the limiting terminal and a proposed correction at actual voltage',
                    topics: ['NERC TPL-001 and TPL-008', 'MOD-032 and MOD-033 model validation', 'FAC-008 equipment ratings', 'ERCOT planning criteria']
                },
                {
                    id: 23,
                    title: 'Relay loadability, coordination and event review',
                    description: 'Check relay loadability, fault current changes, clearing time and a disturbance record',
                    topics: ['NERC PRC-023 and PRC-027', 'Protection coordination', 'Breaker duty', 'Misoperations and COMTRADE']
                },
                {
                    id: 24,
                    title: 'Substation automation and commissioning evidence',
                    description: 'Trace a signed measurement from the station to SCADA and assemble the acceptance record',
                    topics: ['NERC TOP, IRO and CIP', 'DNP3 and IEC 61850', 'Station DC, EMC and PCB qualification', 'IEEE 1547 and 2800 interconnection']
                },
                {
                    id: 25,
                    title: 'Starting a large motor',
                    description: 'Choose a start that turns the pump without pulling the supply down too far',
                    topics: ['Voltage dip', 'Autotransformer and wye starts', 'Slip', 'Soft starters and drives']
                },
                {
                    id: 26,
                    title: 'Electrical equipment near flammable vapor',
                    description: 'Accept or reject three light fixtures by division and surface temperature',
                    topics: ['Class and division', 'Autoignition temperature', 'NFPA 497 and 499']
                },
                {
                    id: 27,
                    title: 'Two code calculations: a solar string and a feeder',
                    description: 'Find the string voltage on the coldest morning and size a feeder with two checks',
                    topics: ['Cold open-circuit voltage', 'Terminal and insulation limits', 'NEC section numbers']
                },
                {
                    id: 28,
                    title: 'Two field tests: ground resistance and insulation',
                    description: 'Recognize a ground test with no flat region and compare insulation readings at one temperature',
                    topics: ['Fall of potential', '62% rule', 'Insulation resistance', 'Polarization index']
                },
                {
                    id: 29,
                    title: 'How many lights does a room need?',
                    description: 'Count the lights with the lumen method and check the dark spots between them',
                    topics: ['Lumen, candela and lux', 'Lumen method', 'Room cavity ratio', 'Light loss factor']
                },
                {
                    id: 30,
                    title: 'Why did the power bill jump?',
                    description: 'Follow a demand charge through the power factor rule and the ratchet',
                    topics: ['Demand interval', 'Ratchet', 'Power factor charge', 'Load factor']
                },
                {
                    id: 31,
                    title: 'Phasor diagrams: which transformer is this?',
                    description: 'Find the clock number of a transformer from voltmeter readings',
                    topics: ['Line-to-line phasors', 'Delta and wye windings', 'Vector group', 'Parallel transformers']
                },
                {
                    id: 32,
                    title: 'Why does the neutral carry the most current?',
                    description: 'Add up a distorted current and find what the third harmonic does in the neutral',
                    topics: ['Harmonics', 'Total harmonic distortion', 'Neutral current', 'Power quality']
                },
                {
                    id: 33,
                    title: 'How do you test a transformer at full load without a load?',
                    description: 'Read two transformer tests to find the losses, the impedance and the best load',
                    topics: ['Open-circuit test', 'Short-circuit test', 'Core and copper loss', 'Efficiency']
                },
                {
                    id: 34,
                    title: 'Why does the bonding wire go back to the source?',
                    description: 'Find the touch voltage and the body current during a fault to a metal case',
                    topics: ['Bonding wire', 'Touch voltage', 'Body current', 'Ground rod']
                },
                {
                    id: 35,
                    title: 'How far does one lightning mast protect?',
                    description: 'Roll a ball with a radius of 150 ft over a mast and compare the result with the older cone rule',
                    topics: ['Rolling sphere', 'Cone of protection', 'Mast height', 'Lightning rods']
                },
                {
                    id: 36,
                    title: 'What does the neutral carry when the three phases are not equal?',
                    description: 'Add three unequal phase currents as arrows and find the extra loss in the wires',
                    topics: ['Unequal loads', 'Neutral current', 'Wire loss', 'Power factor']
                },
                {
                    id: 37,
                    title: 'Why does a DC motor draw the most current when it stands still?',
                    description: 'Find the speed and the current of a DC motor from two equations',
                    topics: ['Back voltage', 'Starting current', 'Torque', 'Series motor']
                },
                {
                    id: 38,
                    title: 'How long may a fault last?',
                    description: 'Find the longest fault after which a generator stays in step with the grid',
                    topics: ['Equal-area criterion', 'Critical clearing angle', 'Critical clearing time', 'Inertia constant']
                },
                {
                    id: 39,
                    title: 'How does a drive change the speed of an AC motor?',
                    description: 'Change the frequency and the load of a motor on a drive and see the voltage, the speed and the slip',
                    topics: ['Variable-frequency drive', 'Volts per hertz', 'Slip speed', 'Fan and pump savings']
                },
                {
                    id: 40,
                    title: 'What does an oil sample tell about a transformer?',
                    description: 'Cool the oil and see it fill up with the same water, then read two oil reports and find the wet and the old transformer',
                    topics: ['Relative saturation', 'Water in oil and paper', 'Acid number and interfacial tension', 'Furans and paper life']
                },
                {
                    id: 41,
                    title: 'Where does the power go between the terminals and the shaft?',
                    description: 'Follow the power of an induction motor across the air gap and find the heat that slip costs',
                    topics: ['Air-gap power', 'Rotor heat from slip', 'Torque from field speed', 'Efficiency']
                },
                {
                    id: 42,
                    title: 'Who Decides on a New Power Line?',
                    description: 'Follow a new line in Texas from the plan to its first day in service, and find out how early to ask for an outage',
                    topics: ['ERCOT and the PUCT', 'Six steps to a new line', 'Outage requests', 'A real case in South Texas']
                }
            ]
        },
        // ========== MODULE 28: Amplifier Design ==========
        // Every amplifier type, what each is for, and complete audio designs.
        // Separate from the device modules on purpose: knowing how a BJT works
        // does not tell you how to choose between class AB and class D, and
        // that choice is the one a job actually asks for.
        {
            id: 28,
            title: 'Amplifier Design',
            description: 'Every amplifier type, its trade-offs, and complete designs from brief to bench',
            lessons: [
                {
                    id: 1,
                    title: 'The Amplifier Map',
                    description: 'There are only four amplifiers; the source and the load choose for you',
                    topics: ['V/V, V/A, A/V, A/A', 'Impedances are forced, not chosen', 'Gain distribution and Friis', 'Which family to reach for']
                },
                {
                    id: 2,
                    title: 'Amplifier Classes A to H',
                    description: 'Conduction angle decides efficiency, distortion and heatsink size',
                    topics: ['25% and 78.5% derived', 'Worst heat at 64% of swing', 'Why class C needs a tank', 'Class G, H and envelope tracking']
                },
                {
                    id: 3,
                    title: 'The Audio Signal Chain',
                    description: 'Every block, why it is in that order, and where the gain goes',
                    topics: ['dBu vs dBV vs dBFS', 'The first stage sets the noise floor', 'Headroom and dynamic range', 'Where the volume control belongs']
                },
                {
                    id: 4,
                    title: 'Design: A Microphone Preamplifier',
                    description: 'A noise budget in nV/rtHz, taken to a topology and a part',
                    topics: ['-130.8 dBu is the floor at 150 ohm', 'Ropt = en/in', 'Why phantom power is free', 'Gain inside the loop, not at the input']
                },
                {
                    id: 5,
                    title: 'Design: A 50 W Class AB Power Amplifier',
                    description: 'A complete channel from brief to heatsink, with acceptance tests and abuse cases',
                    topics: ['Rails from sqrt(2PRL)', 'Heat at 64% of swing', 'Degenerate to place the crossover', 'What dies, and it is usually not the amplifier']
                },
                {
                    id: 6,
                    title: 'Design: A Class D Amplifier',
                    description: 'The same 50 W the other way: modulator, bridge, filter, and the EMI you buy it with',
                    topics: ['Loss follows frequency not volume', 'The speaker is part of the filter', 'Dead time is crossover distortion', 'No load is now dangerous']
                },
                {
                    id: 7,
                    title: 'Design: A Headphone Amplifier',
                    description: 'One output that has to drive a 37:1 range of loads, and why output impedance is a tone control',
                    topics: ['5 V for high Z, 20 mA for low', 'Zout against a swinging load', 'The op-amp is not the problem', 'Excess gain is a hazard']
                }
            ]
        },
        // ========== MODULE 29: PCB Design and Layout ==========
        // The board is a circuit element, not a way of connecting circuit
        // elements. Everything the schematic promises is delivered or lost
        // here, and the stackup decision - made in the first hour of a project
        // and rarely revisited - constrains everything that follows.
        {
            id: 29,
            title: 'PCB Design and Layout',
            description: 'Stackup, return paths, impedance, safety spacing and the calculations behind them',
            lessons: [
                {
                    id: 1,
                    title: 'Return Current: The Idea Everything Else Rests On',
                    description: 'Current flows in loops, and at speed the return chooses inductance over resistance',
                    topics: ['The loop, not the trace', 'Least resistance vs least inductance', 'The crossover frequency', 'Why a split plane is a slot antenna']
                },
                {
                    id: 2,
                    title: 'Stackup: The Decision That Constrains Everything',
                    description: 'Why every signal layer needs an adjacent ground plane',
                    topics: ['4, 6 and 8 layer stackups', 'Ground adjacency', 'Thin dielectrics', 'Plane capacitance and what it is really worth']
                },
                {
                    id: 3,
                    title: 'Impedance Control and the Calculators',
                    description: 'Microstrip, stripline, and what a field solver knows that a formula does not',
                    topics: ['Microstrip and stripline geometry', 'Aspect ratio rules of thumb', 'Where closed-form equations fail', 'Working with your fabricator']
                },
                {
                    id: 4,
                    title: 'Creepage, Clearance and the Safety Standards',
                    description: 'IPC-2221, IEC 60664-1 and IEC 62368-1, and how to actually apply them',
                    topics: ['Creepage vs clearance', 'Pollution degree and CTI material group', 'Overvoltage category', 'Slots, coating and altitude']
                },
                {
                    id: 5,
                    title: 'Trace Width, Current and Temperature Rise',
                    description: 'IPC-2221 and IPC-2152, copper resistance, vias and where the heat goes',
                    topics: ['The IPC-2221 area equation', 'Why IPC-2152 replaced it', 'Sheet resistance and IR drop', 'Via current and inductance']
                },
                {
                    id: 6,
                    title: 'Layout Strategy: Placement, Partitioning and Flow',
                    description: 'The decisions made before a single trace is routed, which decide whether routing works',
                    topics: ['Placement is 90% of layout', 'Partitioning by function', 'Decoupling loop inductance', 'Design rules that are myths']
                },
                {
                    id: 7,
                    title: 'Reading Real Layouts: Three Boards, Measured',
                    description: 'Three real KiCad boards critiqued from their files - and why DRC-clean is not the same as correct',
                    topics: ['An LDO with 41 mV outside the loop', 'A buck whose FB passes the inductor', 'An autorouted 4-layer board with no reference plane', 'The review checklist they produce']
                },
                {id: 8, title: 'Capacitor Banks: Package, Bias and Antiresonance', description: 'Select capacitor banks using complex impedance and real evidence', topics: ['0201 versus 0402', 'Equal and mixed values', 'Shared inductance', 'Measured versus simulated data']
                },
                {id: 9, title: 'PMIC and BGA Power Layout', description: 'Place capacitors by their complete power and return paths', topics: ['Pin-pair floorplanning', 'T, Y, V and plane connections', 'Corners and underside placement', 'Extraction and measurement']
                },
                {id: 10, title: 'Regulator Capacitors and Feedback', description: 'Input, output and feedback networks from calculation to layout', topics: ['Buck capacitor sizing', 'Kelvin sensing', 'LDO stability', 'RF and EMC filters']
                },
                {id: 11, title: 'Stackups, Vias and Assembly Constraints', description: 'Carry return paths through layers and release a manufacturable layout', topics: ['Reference changes', 'Microvias and laser drilling', 'Stacked versus staggered', '0201 DFM']
                },
                {id: 12, title: 'PC, Server and Aerospace Power Implementation', description: 'Apply TLVR, multiphase modules, LDOs and power-domain load switches', topics: ['Phase transitions', 'Modular current sharing', 'Load-switch inrush', 'Application qualification']
                },
                {id: 13, title: 'From layout to assembled board: Gerber files, surface finishes and reflow', description: 'Send out complete manufacturing files, choose a surface finish and size the stencil openings', topics: ['Gerber X2 and drill files', 'Solder mask and finishes', 'Stencil area ratio', 'Thermal pads and reflow']
                },
                {id: 14, title: 'Testing and debugging a board: inspection, test points, JTAG and SWD', description: 'Find assembly faults with cameras, X-rays and probes, and reach the chips through a debug connector', topics: ['Optical and X-ray inspection', 'Flying probe and in-circuit test', 'JTAG boundary scan', 'SWD debug port']
                },
                {id: 15, title: 'Can you put vias on the SW node of a buck converter?', description: 'Separate the high di/dt input capacitor hot loop from the continuous-current SW-to-inductor path, and see when SW vias help or inject capacitive noise', topics: ['Buck converter hot loop', 'SW node vias', 'Switch-node ringing', 'Capacitive dV/dt coupling']
                }
            ]
        },
        // ========== MODULE 30: SIGNAL AND POWER INTEGRITY ==========
        // Opened in December 2026. Lessons 1-3 are the base the others build on.
        // The numbers come from assets/link-power-model.js.
        {
            id: 30,
            title: 'Signal and Power Integrity',
            description: 'Loss, multi-level signaling, error correction, equalization, loss budgets and the power network up to the die',
            lessons: [
                {
                    id: 1,
                    title: 'Lossy Lines: Why the Eye Closes',
                    description: 'Predict loss per inch, choose a laminate and see what the loss does to data',
                    topics: ['Dielectric loss', 'Skin effect and roughness', 'Intersymbol interference', 'Choosing a laminate']
                },
                {
                    id: 2,
                    title: 'NRZ, PAM3, PAM4 and Error Correction',
                    description: 'What extra signal levels buy, what they cost and how links repair the errors',
                    topics: ['Nyquist frequency', 'Level penalty', 'Forward error correction', 'USB4 version 2 and PCIe 6.0']
                },
                {
                    id: 3,
                    title: 'The Power Network from Regulator to Die',
                    description: 'Which part of the impedance curve the board can fix, and which it cannot',
                    topics: ['Target impedance', 'Package and die resonance', 'Flat impedance', 'Rogue waves']
                },
                {
                    id: 4,
                    title: 'Equalization: Opening a Closed Eye',
                    description: 'Three circuits that undo the line, one step at a time, and what each one costs',
                    topics: ['Transmit filter (FFE)', 'Peaking stage (CTLE)', 'Decision feedback (DFE)', 'Error bursts and noise']
                },
                {
                    id: 5,
                    title: 'Channel Loss Budgets: From Chip to Chip',
                    description: 'Share out the decibels, turn what is left into inches and choose a repeater',
                    topics: ['PCIe loss budgets', 'Loss per inch to length', 'Heat and margin', 'Redrivers and retimers']
                }
            ]
        },
        // ========== MODULE 31: Engineering Mathematics ==========
        {
            id: 31,
            title: 'Engineering Mathematics',
            description: 'From signal phase and test statistics to circuit equations, calibration, fields, waves and transforms',
            lessons: [
                {
                    id: 1,
                    title: 'Sinusoids, phase and threshold crossings',
                    description: 'Predict the first rising crossing and the time above threshold',
                    topics: ['Inverse trigonometry', 'Comparator duty cycle', 'Trigger jitter']
                },
                {
                    id: 2,
                    title: 'Complex gain and phasors',
                    description: 'Recover delay and attenuation in a sensor filter',
                    topics: ['Polar division', 'RC frequency response', 'Phase delay']
                },
                {
                    id: 3,
                    title: 'Counting, sets and test coverage',
                    description: 'Count unique test pairs and locate gaps in a validation plan',
                    topics: ['Inclusion and exclusion', 'Permutations and combinations', 'Validation matrices']
                },
                {
                    id: 4,
                    title: 'Coordinate geometry and acceptance limits',
                    description: 'Find the closest approach to a target and solve a line-circle intersection',
                    topics: ['Orthogonal projection', 'Line and circle intersections', 'Tolerance margin']
                },
                {
                    id: 5,
                    title: 'Derivatives, integrals and power sensitivity',
                    description: 'Optimize a load and quantify competing sources of error',
                    topics: ['Partial derivatives', 'Maximum power transfer', 'Pulse energy']
                },
                {
                    id: 6,
                    title: 'Differential equations and settling time',
                    description: 'Derive a forced RC step from its initial value and set a sampling deadline',
                    topics: ['First-order ODE', 'Initial conditions', 'ADC acquisition']
                },
                {
                    id: 7,
                    title: 'Matrices, eigenvectors and calibration',
                    description: 'Recover two sensor inputs and recognize ill-conditioned data',
                    topics: ['Rank and null space', 'Condition number', 'Sensor mixing']
                },
                {
                    id: 8,
                    title: 'Vectors, flux and circulation',
                    description: 'Connect a sheet-current field to charge conservation and rotation',
                    topics: ['Dot and cross products', 'Divergence and curl', 'Green’s theorem']
                },
                {
                    id: 9,
                    title: 'Test data, failure rates and confidence',
                    description: 'Decide what a small test result can rule out',
                    topics: ['Sample standard deviation', 'Binomial bound', 'Normal tail', 'Conditional probability']
                },
                {
                    id: 10,
                    title: 'Node voltages and equivalent sources',
                    description: 'Solve two supplies that share one load, three ways',
                    topics: ['Node equation', 'Thevenin and Norton', 'Superposition', 'Loop currents']
                },
                {
                    id: 11,
                    title: 'Fields from charges and currents',
                    description: 'Find the force between two bus bars and the voltage that an air gap can hold',
                    topics: ['Ampère’s law', 'Gauss’s law', 'Faraday’s law', 'Capacitance']
                },
                {
                    id: 12,
                    title: 'Laplace transforms with a start value',
                    description: 'Find the peak voltage after a live cable is plugged in',
                    topics: ['Transform of a derivative', 'Partial fractions', 'Inverse transform', 'Final value']
                },
                {
                    id: 13,
                    title: 'Fourier series: what is inside a pulse train?',
                    description: 'Find the harmonic that a radio hears and the duty cycle that removes it',
                    topics: ['Series coefficients', 'Parseval’s relation', 'Fourier transform pairs', 'Gibbs effect']
                },
                {
                    id: 14,
                    title: 'Fourier, Laplace and z: three views of one filter',
                    description: 'Turn an analog filter into code and find where its frequencies land',
                    topics: ['z-transform', 'Bilinear rule', 'Prewarping', 'Impulse invariance']
                },
                {
                    id: 15,
                    title: 'Plane waves: what does a wall do to a radar beam?',
                    description: 'Go from two laws to a wave, then choose the thickness of a lid',
                    topics: ['Maxwell’s equations', 'Wave impedance', 'Reflection coefficient', 'Dielectric constant']
                },
                {
                    id: 16,
                    title: 'How long must you listen to tell two tones apart?',
                    description: 'Find the spacing of the frequencies in a discrete Fourier transform and see why a tone between two of them smears',
                    topics: ['Discrete Fourier transform', 'Bins', 'Leakage', 'Record length']
                },
                {
                    id: 17,
                    title: 'What does a filter do to one single sample?',
                    description: 'Predict the output of a filter from its answer to one sample, then choose the length of a moving average',
                    topics: ['Impulse response', 'Convolution', 'Moving average', 'FIR and IIR filters']
                },
                {
                    id: 18,
                    title: 'Will the process stay within its limits?',
                    description: 'Compare the spread and the average of a process with its limits, and take the meter out of the result',
                    topics: ['Process capability', 'Cp and Cpk', 'Normal distribution', 'Gauge study']
                },
                {
                    id: 19,
                    title: 'What does 20 dB mean?',
                    description: 'Turn decibels into ratios and back, add the stages of a chain, and tell a ratio from a level',
                    topics: ['Decibel', 'Voltage and power ratios', 'Adding gains', 'dBm, dBV and dBu']
                },
                {
                    id: 20,
                    title: 'Coils in DC circuits',
                    description: 'How coil current rises and falls, the time constant L/R, and the voltage spike when a switch opens',
                    topics: ['Inductance', 'RL time constant', 'Stored magnetic energy', 'Freewheeling diode']
                },
                {
                    id: 21,
                    title: 'Series and parallel RLC resonance',
                    description: 'Resonant frequency, quality factor Q, bandwidth, voltages above the source, and damping',
                    topics: ['Resonant frequency', 'Quality factor Q', 'Bandwidth', 'Damping']
                },
                {
                    id: 22,
                    title: 'The ideal transformer',
                    description: 'Turns ratio, voltage and current ratios, reflected resistance, polarity dots, and what a real transformer adds',
                    topics: ['Turns ratio', 'Reflected resistance', 'Dot convention', 'Real transformer model']
                }
            ]
        },
        // ========== MODULE 32: Digital Design ==========
        {
            id: 32,
            title: 'Digital Design',
            description: 'From number formats and gates to FPGA timing, PLC motor control, production test, networks, operating systems, software and machine learning',
            lessons: [
                {
                    id: 1,
                    title: 'Binary, hexadecimal and signed fixed point',
                    description: 'Decode a register and move its binary point without changing the stored bits',
                    topics: ['Two’s complement', 'Fixed-point scaling', 'Radix conversion']
                },
                {
                    id: 2,
                    title: 'Boolean algebra and active-low controls',
                    description: 'Prove an enable equation and catch a missing pair of parentheses',
                    topics: ['De Morgan’s laws', 'Truth tables', 'Interlock polarity']
                },
                {
                    id: 3,
                    title: 'Gates, full adders and overflow',
                    description: 'Follow carry through four stages and compare signed and unsigned results',
                    topics: ['Ripple carry', 'Full adder', 'Signed overflow']
                },
                {
                    id: 4,
                    title: 'Karnaugh maps and static hazards',
                    description: 'Group a wraparound pair and locate a pulse caused by unequal path delays',
                    topics: ['Gray code', 'Sum of products', 'Consensus term']
                },
                {
                    id: 5,
                    title: 'Flip-flops, resets and modulo counters',
                    description: 'Predict every register value before and after a synchronous reset',
                    topics: ['D flip-flop', 'Synchronous reset', 'Clock enable']
                },
                {
                    id: 6,
                    title: 'FPGA lookup tables and Verilog',
                    description: 'Program a three-input lookup table and verify a majority voter',
                    topics: ['LUT3', 'Verilog HDL', 'Majority vote']
                },
                {
                    id: 7,
                    title: 'Finite-state machines and sequence detection',
                    description: 'Derive a serial detector and trace overlapping matches one bit at a time',
                    topics: ['Mealy and Moore', 'Transition tables', 'Overlapping matches']
                },
                {
                    id: 8,
                    title: 'Setup, hold and clock skew',
                    description: 'Separate early and late data arrivals in a register-to-register timing budget',
                    topics: ['Static timing', 'Clock skew', 'Metastability']
                },
                {
                    id: 9,
                    title: 'Motor control, ladder logic and PLC scans',
                    description: 'Trace a seal-in command through an interlock loss and budget the input-to-output delay',
                    topics: ['Programmable logic controller', 'Motor starter', 'Ladder logic', 'Scan cycle', 'Restart']
                },
                {
                    id: 10,
                    title: 'Design for test, scan chains and fault coverage',
                    description: 'Calculate production test time and distinguish fault coverage from outgoing quality',
                    topics: ['Design for testability', 'Scan chains', 'Fault coverage', 'BIST', 'Silicon test']
                },
                {
                    id: 11,
                    title: 'Networks: layers, addresses and routes',
                    description: 'Tell whether two devices can talk directly, and what a broken cable takes down',
                    topics: ['Prefix length', 'TCP and UDP', 'Topology', 'Firewalls']
                },
                {
                    id: 12,
                    title: 'Error control, characters and compression',
                    description: 'Repair a flipped bit, spot a wrong character set and shorten a message',
                    topics: ['Hamming code', 'CRC', 'UTF-8', 'Huffman code']
                },
                {
                    id: 13,
                    title: 'Will the code finish in time?',
                    description: 'Find the worst finish time of a task and see why averages mislead',
                    topics: ['Response time', 'Rate monotonic', 'Cache misses', 'Big O']
                },
                {
                    id: 14,
                    title: 'How do programs share one computer?',
                    description: 'Translate a program address to real memory and compare containers with virtual machines',
                    topics: ['Pages and frames', 'TLB', 'Page fault', 'Containers and virtual machines']
                },
                {
                    id: 15,
                    title: 'Is 99% accuracy any good?',
                    description: 'Move a threshold and see what precision and recall say that accuracy hides',
                    topics: ['Confusion matrix', 'Precision and recall', 'Overfitting', 'Data splits']
                },
                {
                    id: 16,
                    title: 'Where do you keep the data?',
                    description: 'Size a ring buffer for the longest gap and choose a structure by the search it needs',
                    topics: ['Ring buffer', 'Sorted array', 'Hash table', 'Memory use']
                },
                {
                    id: 17,
                    title: 'How much faster will it get?',
                    description: 'Find the limit of extra cores and work out a run time from an instruction mix',
                    topics: ['Amdahl’s law', 'Cycles per instruction', 'Profiling']
                },
                {
                    id: 18,
                    title: 'What do the tools tell you?',
                    description: 'Read a size report, a call stack and a static analysis warning',
                    topics: ['Flash and RAM', 'Call stack', 'Watchpoint', 'Static analysis']
                },
                {
                    id: 19,
                    title: 'How does a program talk to a device?',
                    description: 'Find the cost of interrupts and follow one read through the driver and back',
                    topics: ['Device driver', 'Interrupt handler', 'Polling', 'Direct memory access']
                },
                {
                    id: 20,
                    title: 'Will the model fit on the chip?',
                    description: 'Count the memory, time and energy that a neural network needs on a small chip',
                    topics: ['Neural network layers', 'Quantization', 'RAM per layer', 'Average power']
                },
                {
                    id: 21,
                    title: 'How far can one instruction reach?',
                    description: 'Split a number into the parts that two instructions can carry and find the limits of loads and jumps',
                    topics: ['Instruction fields', 'Sign extension', 'Address calculation', 'Branch reach']
                },
                {
                    id: 22,
                    title: 'What runs before main?',
                    description: 'Divide the RAM of a small chip and follow it from reset to the first line of the program',
                    topics: ['Reset vector', 'Startup code', 'Stack room', 'Bootloader']
                },
                {
                    id: 23,
                    title: 'Why does memory make the processor wait?',
                    description: 'Find the real data rate of a memory and what a flash write can change',
                    topics: ['DRAM rows', 'Refresh', 'SRAM', 'Flash erase']
                },
                {
                    id: 24,
                    title: 'How many tests are enough?',
                    description: 'Compare the tests for every combination with the smallest set that shows each condition matters',
                    topics: ['Statement coverage', 'Decision coverage', 'MC/DC', 'Verification and validation']
                },
                {
                    id: 25,
                    title: 'How many disks may fail?',
                    description: 'Compare four ways to arrange disks by what they store and how many failures they survive',
                    topics: ['RAID levels', 'Parity', 'Mirrored disks', 'NAS and SAN']
                },
                {
                    id: 26,
                    title: 'Why is 0.1 + 0.2 not 0.3?',
                    description: 'Store a number with a few bits and see the nearest value, the gap to its neighbors and the error',
                    topics: ['Floating point', 'Rounding error', 'Gap between neighbors', 'Lost additions']
                },
                {
                    id: 27,
                    title: 'How do you build a toggle without a clock?',
                    description: 'Follow one complete design of a circuit without a clock and see what a poor choice of state codes does',
                    topics: ['Asynchronous design', 'Flow table', 'State codes and races', 'Hazard cover']
                },
                {
                    id: 28,
                    title: 'Why does a counter lose counts when an interrupt writes to it too?',
                    description: 'Find how often a shared counter loses a count, and close the gap with a short critical section',
                    topics: ['Lost update', 'Torn read', 'volatile', 'Critical section', 'Mutex and deadlock']
                },
                {
                    id: 29,
                    title: 'Synthesizable Verilog: modules, assignments and latch traps',
                    description: 'Write Verilog that behaves the same in simulation and in hardware, with the right assignment, enough bits and no accidental latch',
                    topics: ['Modules and ports', 'Blocking vs nonblocking', 'Event queue', 'Latch inference', 'Bit-width truncation']
                },
                {
                    id: 30,
                    title: 'Finite-state machines and datapaths in Verilog',
                    description: 'Split a design into a state machine and a datapath, keep glitches off its outputs and choose between binary and one-hot states',
                    topics: ['Control and datapath', 'Two-always vs three-always FSM', 'Mealy vs Moore vs registered', 'State encodings', 'Named ports']
                },
                {
                    id: 31,
                    title: 'Self-checking testbenches and verification',
                    description: 'Write a testbench that drives a design, checks every output by itself and counts the errors, and find how many random tests a rare bug needs',
                    topics: ['Self-checking testbench', 'Clock and negedge drive', 'Case equality ===', 'Directed vs random tests', 'Assertions and coverage']
                },
                {
                    id: 32,
                    title: 'Bare-metal C: memory-mapped registers, bit masks and interrupts',
                    description: 'Switch a pin by writing a register, keep an interrupt from undoing the change and work out how much CPU time interrupts take',
                    topics: ['Memory-mapped I/O', 'volatile and stdint.h', 'Bit masks and BSRR', 'NVIC priority and tail-chaining']
                },
                {
                    id: 33,
                    title: 'Direct memory access (DMA): circular buffers, throughput and cache coherency',
                    description: 'Let hardware copy samples while the CPU works, check that each half of the buffer is processed in time and keep the CPU cache from hiding new data',
                    topics: ['DMA streams and BusMatrix', 'Circular ping-pong HT/TC', 'Processing deadline', 'D-cache clean and invalidate']
                },
                {
                    id: 34,
                    title: 'First RTOS steps: tasks, queues, mutexes and ISR handoff',
                    description: 'Split firmware into tasks that wait without using the CPU, pass data from an interrupt to a task, share a bus safely and size each stack',
                    topics: ['Task states and preemption', 'Queues and FromISR', 'Priority inheritance mutex', 'Task stack words and watermark']
                },
                {
                    id: 35,
                    title: 'The plant is built. Why not just press Start?',
                    description: 'See why a Stop button is wired closed, find four errors between the devices and the screen, and learn from a temporary change that was forgotten',
                    topics: ['Normally closed Stop', 'Signal check', 'Fault bands of 4 to 20 mA', 'Temporary changes']
                },
                {
                    id: 36,
                    title: 'You press Stop. What if the contact is stuck?',
                    description: 'Weld a contact in a drawn circuit, see the second contactor stop the motor, and see why the safety relay refuses the next start',
                    topics: ['Two contactors in series', 'Linked contacts', 'Feedback', 'Safety relay']
                }
            ]
        },
        {
            id: 34,
            title: 'Chip Design Flow',
            description: 'How an idea becomes a chip: the steps from a specification to a list of gates, shown on one small counter, and then the transistors and the layout of a cell',
            lessons: [
                {
                    id: 1,
                    title: 'From an idea to a chip: the map',
                    description: 'Open the 19 steps from a specification to a packaged chip one by one, and see how far a failed check sends you back',
                    topics: ['Steps of the design flow', 'One design in six forms', 'Checks and return paths', 'Verification and testing']
                },
                {
                    id: 2,
                    title: 'Specification, architecture and a behavioral model',
                    description: 'Turn one sentence into a specification, choose between two counters and read a short program that the RTL has to match',
                    topics: ['Eight points of a specification', 'Counter size and unused codes', 'Binary and ring counter', 'Behavioral model']
                },
                {
                    id: 3,
                    title: 'RTL in three languages and the simulation loop',
                    description: 'Read the same counter in Verilog, SystemVerilog and VHDL, and follow a simulation from an unknown start to the first pulse',
                    topics: ['Register-transfer level', 'Verilog, SystemVerilog and VHDL', 'Testbench loop', 'X and Z in a simulation']
                },
                {
                    id: 4,
                    title: 'The gate-level netlist of tick5',
                    description: 'Read a list of 14 cells and 16 nets in drawings and in tables, and watch every net for all 16 input cases',
                    topics: ['Cells, nets and pins', 'One netlist in six drawings', 'Tables by cell and by net', 'All 16 input cases']
                },
                {
                    id: 5,
                    title: 'A flip-flop from nine NAND gates',
                    description: 'Build a latch, make a flip-flop from two of them and follow a clock edge through its gates to find setup and hold time',
                    topics: ['D latch from four NAND gates', 'Master and slave', 'Gate delays after a clock edge', 'Setup and hold time in the gates']
                },
                {
                    id: 6,
                    title: 'CMOS NAND and NOR at transistor level',
                    description: 'Follow the closed path through four transistors for every input, and find out how wide each transistor has to be',
                    topics: ['Pull-up and pull-down network', 'Transistors in series and in parallel', 'Transistor width and resistance', 'Input capacitance and gate delay']
                },
                {
                    id: 7,
                    title: 'Layout: layers, masks and a cell you can read',
                    description: 'Build an inverter layer by layer, from above and in a cut through the chip, and then find your way around a NAND gate',
                    topics: ['Five layers and their masks', 'Gate, diffusion and contact', 'W and L in a layout', 'From the layout back to the circuit']
                },
                {
                    id: 8,
                    title: 'Standard cells and the cell library',
                    description: 'Line up cells of the same height in a row, read what a library says about them and pick an inverter that is strong enough for its load',
                    topics: ['Rows and sites', 'Filler and tap cells', 'Drive strength and load', 'Delay tables of a real library']
                }
            ]
        },
        {
            id: 35,
            title: 'The Hardware Behind Screens, PCs and Games',
            description: 'What happens inside the cables and boxes of a computer, a screen and a game console, bit by bit',
            lessons: [
                {
                    id: 1,
                    title: 'What travels through an HDMI cable?',
                    description: 'Follow a picture from the console to the TV: its border, its ten-bit code, the list that the TV sends back and the wire for commands',
                    topics: ['Lanes, DDC, CEC and hot plug detect', 'Pixel clock and blanking', 'TMDS code', 'EDID read']
                },
                {
                    id: 2,
                    title: 'The box says HDMI 2.1. What does that promise?',
                    description: 'Compare the versions from 1.0 to 2.2, calculate the rate of a picture and find out which part of the chain holds it back',
                    topics: ['Versions and optional features', 'TMDS and FRL rates', 'Bits per color and color format', 'Cable names']
                },
                {
                    id: 3,
                    title: 'You press the button. When does the screen change?',
                    description: 'Add up the waits between a button press and the new picture, and test with two lamps how small a delay you can see',
                    topics: ['Polling interval', 'Frame time', 'Refresh and scan-out', 'What VRR and game mode change']
                },
                {
                    id: 4,
                    title: 'Why does a worn stick make your character walk by itself?',
                    description: 'Turn the voltage of a thumbstick into the speed of a character, and see what wear, a dead zone and a magnet change',
                    topics: ['A stick is two voltage dividers', 'From voltage to a number', 'Wear and the dead zone', 'Hall sensor sticks']
                },
                {
                    id: 5,
                    title: 'How can three pressed keys make a fourth one appear?',
                    description: 'Scan a key matrix, catch its ghost key and block it with diodes',
                    topics: ['Key matrix and scan', 'Ghost keys', 'Diodes in a matrix', 'Wiring without ghosts']
                },
                {
                    id: 6,
                    title: 'How does a mouse know that it has moved?',
                    description: 'Compare tiny pictures of the desk to work out a movement, and see what counts per inch and pointer speed do',
                    topics: ['Optical mouse sensor', 'Finding a movement from two pictures', 'Counts per inch and pointer speed']
                },
                {
                    id: 7,
                    title: 'What do a keyboard and a mouse tell the computer?',
                    description: 'Hold keys down and read the eight bytes that a keyboard sends, then the three bytes of a mouse',
                    topics: ['The 8-byte report of a keyboard', 'Key codes and Shift', 'Hexadecimal digits', 'The 3-byte report of a mouse', 'Negative numbers in a byte']
                },
                {
                    id: 8,
                    title: 'How does an E travel through two wires?',
                    description: 'Turn a byte into swaps on D+ and D−, and follow a whole USB message bit by bit',
                    topics: ['USB data wires D+ and D−', 'A swap for every 0', 'Bit stuffing', 'Start pattern, check bits and end', 'Question, answer and ACK']
                },
                {
                    id: 9,
                    title: 'Why can a cable with the right plug still be slow?',
                    description: 'Plug in three USB cables that look the same, see which wires they have, and use one timed copy to test a cable of your own',
                    topics: ['Wires of a USB cable', 'D+ and D− and the fast pairs', 'Charge only cables', 'Shortest time of a copy', 'Rate and length of a cable']
                },
                {
                    id: 10,
                    title: 'What shakes in the controller?',
                    description: 'Turn a weight that is mounted off center on its shaft, set its speed with short pulses, and find the best frequency of a weight on springs',
                    topics: ['Vibration motor', 'The voltage that a turning motor makes', 'Short pulses and the speed of a motor', 'Linear resonant actuator (LRA)']
                }
            ]
        },
        {
            id: 36,
            title: 'USB, from the Plug to the Chip',
            description: 'Plugs, contacts, names and rates of USB, and what the two ends say to each other',
            lessons: [
                {
                    id: 1,
                    title: 'Which plug is this, and what does each contact do?',
                    description: 'Lay eight plugs over eight sockets, find the job of a marked contact and push a plug in to see which contacts touch first',
                    topics: ['A and B plugs', 'Mini, Micro and the oval plug', 'Contacts and wire colors', 'Which plug fits which socket', 'The ID contact']
                },
                {
                    id: 2,
                    title: 'Why does the oval plug fit both ways?',
                    description: 'Turn a flat and an oval plug over, see which contacts meet, and find out how two voltages show which side is up',
                    topics: ['Contacts of the oval plug', 'What half a turn changes', 'CC1 and CC2', 'The switch for the fast pairs']
                },
                {
                    id: 3,
                    title: 'What do "USB 3.2 Gen 2x2" and the other names mean?',
                    description: 'Choose the two ends of a cable, compare the rates behind twelve names and see what a port and a drive agree on',
                    topics: ['What the plugs allow', 'Gen 1, Gen 2 and x2', 'One and two lanes', 'Bits, bytes and line codes', 'USB4']
                },
                {
                    id: 4,
                    title: 'How much current may the phone take?',
                    description: 'Connect a phone to a charger, change the offer and read the voltage that stands for the current',
                    topics: ['Two resistors as a divider', 'Default, 1.5 A and 3 A', 'The chip in a cable', 'The resistor in a cable with an A plug']
                },
                {
                    id: 5,
                    title: 'What happens in the first second after you plug in?',
                    description: 'Step through the first quarter of a second on D+ and D−, read the eight bytes of each request and see where a fault stops everything',
                    topics: ['Attach, wait and reset', 'Chirps for 480 Mbit/s', 'Requests of eight bytes', 'Addresses', 'Current before and after the configuration']
                },
                {
                    id: 6,
                    title: 'How do a mouse, a drive, headphones and a camera share one cable?',
                    description: 'Fill the rows of time on the cable with devices, see what is left for the drive and which device is refused',
                    topics: ['Frames and microframes', 'Interrupt transfers', 'Isochronous transfers', 'Bulk transfers', 'Why a device is refused']
                },
                {
                    id: 7,
                    title: 'How does the computer recognize a keyboard?',
                    description: 'Read the bytes in which five devices describe themselves, and find the numbers that choose the driver',
                    topics: ['Device and configuration descriptor', 'Interfaces and class numbers', 'Endpoint descriptors', 'Which driver Windows and Linux take', 'Several jobs in one device']
                }
            ]
        },
        {
            id: 37,
            title: 'Building Power',
            description: 'Size and check the power system of a building: the load list, the one-line diagram, the study, the settings of the breakers and a voltage measurement that misleads',
            lessons: [
                {
                    id: 1,
                    title: 'How does a list of loads become a panel and a transformer?',
                    description: 'Balance the three phases of a panel, find the demand of a small office building and choose its transformer',
                    topics: ['Panel schedule', 'Phase balance', 'Demand factor', 'Transformer size']
                },
                {
                    id: 2,
                    title: 'What does a one-line diagram tell you, and what does it leave out?',
                    description: 'Open the breakers of a building one by one and see which panels go dark',
                    topics: ['One-line symbols', 'Transfer switch', 'Labels on a one-line', 'Single path']
                },
                {
                    id: 3,
                    title: 'What is in a power system study, and what can a different transformer do to it?',
                    description: 'Change the impedance of a transformer and compare the fault current at two boards with their ratings',
                    topics: ['Percent impedance', 'Fault current', 'Rating of a board', 'Parts of a study']
                },
                {
                    id: 4,
                    title: 'Why does a new breaker open every time a motor starts?',
                    description: 'Read two trip curves, choose the settings and see which breaker opens in a fault',
                    topics: ['Trip curve', 'Instantaneous pickup', 'Selective coordination', 'Table of settings']
                },
                {
                    id: 5,
                    title: 'Why does a wire show a voltage when nothing feeds it?',
                    description: 'Turn the switch of a multimeter, compare a ghost voltage with a live wire, and find out when a low reading or a dark light is wrong',
                    topics: ['Ghost voltage', 'Input impedance of a meter', 'LoZ', 'Non-contact voltage detector']
                }
            ]
        },
        {
            id: 38,
            title: 'Curious Circuits',
            description: 'A circuit whose signal never repeats, an amplifier that finds a signal far below the noise, and a coil that tells metals apart',
            lessons: [
                {
                    id: 1,
                    title: 'How can five parts make a signal that never repeats?',
                    description: 'Turn one resistor and watch a dot become a loop, two loops and then a curve that never repeats',
                    topics: ['Chua\'s circuit', 'Chaos', 'Period doubling', 'Negative resistance']
                },
                {
                    id: 2,
                    title: 'How can you find a signal that is far smaller than the noise?',
                    description: 'Turn on a lock-in amplifier, choose how long it averages and see what the wait buys',
                    topics: ['Lock-in amplifier', 'Reference and phase', 'Noise bandwidth', 'Analog switch']
                },
                {
                    id: 3,
                    title: 'How can a coil tell a nickel from a quarter, and why can it never say gold?',
                    description: 'Move a search head over buried coins, a gold ring and an iron ball, and see what the arrow and the bar can tell',
                    topics: ['Metal detector', 'Eddy currents', 'Phase of a target', 'Induction balance']
                }
            ]
        },
        {
            id: 39,
            title: 'Music Electronics',
            description: 'The circuits of a synthesizer and of guitar pedals, one at a time. Play the instrument in each lesson, change a part and hear what it does.',
            lessons: [
                {
                    id: 1,
                    title: 'How can one capacitor play every note?',
                    description: 'A steady current fills a capacitor, and a switch empties it again. Play the circuit, choose the current for a note, cut a pulse from the sawtooth and see which harmonics it lacks.',
                    topics: ['Sawtooth oscillator', 'Current and pitch', 'Pulse width and harmonics', 'Reset time and cents']
                },
                {
                    id: 2,
                    title: 'How does one knob turn a buzz into a wow?',
                    description: 'Turn the cutoff and the resonance of a synthesizer filter, hear the harmonics come and go, and see how a current sets the cutoff',
                    topics: ['Low-pass filter and harmonics', 'Transconductance amplifier', 'Four-pole filter, 24 dB per octave', 'Resonance and feedback']
                },
                {
                    id: 3,
                    title: 'Why does one note sound plucked and the next one like an organ?',
                    description: 'The voltage of one capacitor sets the loudness of a note. Choose its resistors, watch the note rise, hold and fade, and follow this voltage into the amplifier.',
                    topics: ['Attack, decay, sustain, release', 'Charging and discharging one capacitor', 'Decibels of a fading note', 'Voltage-controlled amplifier']
                },
                {
                    id: 4,
                    title: 'What is the difference between vibrato and tremolo?',
                    description: 'One slow wave can move the pitch or the loudness of a tone up and down. Build it with two op-amps, choose its rate, find the right place to add it, and play the complete synthesizer.',
                    topics: ['Vibrato and tremolo', 'Triangle oscillator', 'Cents and hertz', 'Sidebands']
                },
                {
                    id: 5,
                    title: 'How can a box play a tune by itself?',
                    description: 'A clock, a counter and eight knobs play eight notes in a loop. This is a step sequencer. Follow the counter, store each note as a voltage, and choose the resistor that sets the tempo.',
                    topics: ['Step sequencer', 'Clock and counter', 'One volt per octave', 'Tempo of a 555 timer']
                },
                {
                    id: 6,
                    title: 'How can a chain of capacitors make an echo?',
                    description: 'Thousands of small capacitors hand a sound on, and it comes out late. See why every second one is empty, choose the clock and the chips, set the echoes, and use the same kind of chain for a chorus.',
                    topics: ['Bucket-brigade delay', 'Echo and feedback', 'Clock and bandwidth', 'Chorus']
                },
                {
                    id: 7,
                    title: 'How does a pedal make a guitar say wah?',
                    description: 'A foot potentiometer drives an inverted copy of the coil voltage back through a 10 nF capacitor so it acts up to 30 times larger, sweeping one resonant peak from 410 Hz to 2.25 kHz.',
                    topics: ['Wah pedal', 'Miller capacitance', 'Parallel RLC Q and bandwidth', 'Pot taper and coil loss']
                },
                {
                    id: 8,
                    title: 'Where do the moving gaps of a phaser come from?',
                    description: 'Four all-pass stages leave every frequency at full height while shifting its phase. Mixing the shifted wave back with the dry guitar cancels odd half-turns into moving notches steered by JFETs.',
                    topics: ['All-pass phase shifter', 'Notch cancellation', 'JFET as voltage-controlled resistor', '2, 4 and 6 stages']
                },
                {
                    id: 9,
                    title: 'Why does a germanium fuzz sound different on a warm day?',
                    description: 'Two germanium PNP transistors clip one half of a guitar wave first. Warming raises junction leakage, lowering the resting voltage and shifting the balance between odd and even harmonics.',
                    topics: ['Germanium fuzz', 'Asymmetric clipping and even harmonics', 'Saturation current temperature drift', 'Complete six-pedal board']
                },
                {
                    id: 10,
                    title: 'Why does a synthesizer drift out of tune as it warms up?',
                    description: 'A matched NPN pair turns a 1 V/oct keyboard voltage into an exponential current, while thermal voltage VT = kT/q shrinks every octave as the case warms until a tempco resistor cancels the drift.',
                    topics: ['1 V/oct exponential converter', 'Matched transistor pair', 'Thermal voltage scale drift', 'Tempco resistor compensation']
                }
            ]
        },
        {
            id: 33,
            title: 'First Circuits',
            description: 'Current, voltage, resistance and simple circuits from the start, for readers who have never taken a circuits course',
            lessons: [
                {
                    id: 0,
                    title: 'Do you need First Circuits? Seven questions',
                    description: 'Find out which of the nine lessons you need, and test yourself again a few days after the last one',
                    topics: ['Check what you know', 'Where to start', 'Seven more questions for later']
                },
                {
                    id: 1,
                    title: 'What moves in a circuit, and is any of it used up?',
                    description: 'Find out what current is, and compare it before and after a lamp',
                    topics: ['Charge', 'Current', 'Closed loop', 'Conventional current']
                },
                {
                    id: 2,
                    title: 'What does 9 V on a battery mean?',
                    description: 'See voltage as energy for each coulomb, and find what a lamp uses up',
                    topics: ['Voltage', 'Energy', 'Power', 'Voltmeter']
                },
                {
                    id: 3,
                    title: 'What decides how much current flows?',
                    description: 'Change a resistor and a battery, and find the current with Ohm’s law',
                    topics: ['Resistance', 'Ohm’s law', 'Milliamperes and kilohms']
                },
                {
                    id: 4,
                    title: 'How do parts in one loop share the voltage?',
                    description: 'Find the current through two resistors in series and the voltage across each, and check the voltages with Kirchhoff’s voltage law',
                    topics: ['Series', 'Kirchhoff’s voltage law', 'Total resistance', 'Open switch']
                },
                {
                    id: 5,
                    title: 'What happens to the battery current when you add a branch?',
                    description: 'Add up the currents of parallel branches, and find the one resistor that could replace them',
                    topics: ['Parallel', 'Kirchhoff’s current law', 'Junction', 'Equivalent resistance']
                },
                {
                    id: 6,
                    title: 'How do you read a schematic?',
                    description: 'Find the nodes of a circuit, tell series from parallel, and measure voltages from ground',
                    topics: ['Node', 'Ground', 'Series or parallel', 'Three resistors']
                },
                {
                    id: 7,
                    title: 'How do two resistors make a smaller voltage?',
                    description: 'Calculate the output of a voltage divider, and choose a resistor for the output you want',
                    topics: ['Voltage divider', 'Ratio of two resistors', 'Open resistor']
                },
                {
                    id: 8,
                    title: 'Why does the voltage drop when you connect something?',
                    description: 'Find the output of a divider with a load, and use the source resistance to do it faster',
                    topics: ['Load', 'Source resistance', 'Sensor and amplifier input']
                },
                {
                    id: 9,
                    title: 'How do you measure voltage, current and resistance?',
                    description: 'Connect a multimeter to a 9 V battery circuit, and calculate how much it changes the voltage',
                    topics: ['Multimeter', 'Input resistance', 'Tolerance', 'Power rating']
                }
            ]
        }
    ],

    // Calculate total lessons and exercises
    get totalLessons() {
        return this.modules.reduce((sum, mod) => sum + mod.lessons.length, 0);
    },

    get totalModules() {
        return this.modules.length;
    },

    // Get module by ID
    getModule(id) {
        return this.modules.find(m => m.id === id);
    },

    // Get lesson by module and lesson ID
    getLesson(moduleId, lessonId) {
        const module = this.getModule(moduleId);
        if (!module) return null;
        return module.lessons.find(l => l.id === lessonId);
    },

    // Get navigation structure for sidebar
    getNavStructure() {
        return this.modules.map(mod => ({
            id: mod.id,
            title: mod.title,
            lessons: mod.lessons.map(les => ({
                id: les.id,
                title: les.title
            }))
        }));
    }
};

// ===== APP STATE =====
const AppState = {
    currentModule: null,
    currentLesson: null,
    progress: null,

    init() {
        this.progress = AD.getProgress();
        const lastVisited = AD.getLastVisited();
        if (lastVisited) {
            const [modStr, lesStr] = lastVisited.split('/');
            const modId = parseInt(modStr.replace('module-', ''));
            const lesId = parseInt(lesStr.replace('lesson-', ''));
            if (CURRICULUM.getLesson(modId, lesId)) {
                this.currentModule = modId;
                this.currentLesson = lesId;
            }
        }
    },

    setCurrentLocation(moduleId, lessonId) {
        this.currentModule = moduleId;
        this.currentLesson = lessonId;
        AD.setLastVisited(`module-${moduleId}/lesson-${lessonId}`);
    },

    toggleLessonComplete(moduleId, lessonId) {
        const done = AD.toggleLessonDone(moduleId, lessonId);
        this.progress = AD.getProgress();
        return done;
    },

    getModuleProgress(moduleId) {
        const module = CURRICULUM.getModule(moduleId);
        if (!module) return 0;
        const completed = module.lessons.filter(l =>
            AD.isLessonDone(moduleId, l.id)
        ).length;
        return Math.round((completed / module.lessons.length) * 100);
    },

    getOverallProgress() {
        // One validated snapshot per render, including profiles with many attempts.
        const lessons = AD.getProgress().lessons;
        let total = 0;
        let completed = 0;
        CURRICULUM.modules.forEach(mod => {
            mod.lessons.forEach(les => {
                total++;
                if (lessons['m' + mod.id + 'l' + les.id] === true) completed++;
            });
        });
        return total > 0 ? Math.round((completed / total) * 100) : 0;
    }
};

// ===== NAVIGATION =====
const Navigation = {
    init() {
        this.buildSidebar();
        this.updateProgress();
        this.bindSearch();
    },

    buildSidebar() {
        const container = document.getElementById('module-nav');
        if (!container) return;

        let html = '';
        CURRICULUM.modules.forEach(mod => {
            const modProgress = AppState.getModuleProgress(mod.id);
            const isActive = AppState.currentModule === mod.id;
            html += `
                <div class="module-group ${isActive ? '' : 'collapsed'}" data-module="${mod.id}">
                    <button type="button" class="module-header" aria-expanded="${isActive}">
                        <span class="module-title">${mod.id}. ${mod.title}</span>
                        <span class="module-progress">${modProgress}%</span>
                    </button>
                    <div class="lesson-list">
            `;
            mod.lessons.forEach(les => {
                const done = AD.isLessonDone(mod.id, les.id);
                const active = AppState.currentModule === mod.id && AppState.currentLesson === les.id;
                html += `
                    <a href="#module-${mod.id}/lesson-${les.id}"
                       class="lesson-link ${done ? 'completed' : ''} ${active ? 'active' : ''}"
                       data-module="${mod.id}" data-lesson="${les.id}">
                        <span class="lesson-indicator">${done ? '✓' : '○'}</span>
                        <span class="lesson-title">${les.id}. ${les.title}</span>
                    </a>
                `;
            });
            html += '</div></div>';
        });

        container.innerHTML = html;

        // Bind module headers for collapse
        container.querySelectorAll('.module-header').forEach(header => {
            header.addEventListener('click', () => {
                this.fold(header.parentElement, !header.parentElement.classList.contains('collapsed'));
            });
        });
    },

    // Closes or opens a module of the list, and its button says so.
    fold(group, closed) {
        group.classList.toggle('collapsed', closed);
        group.querySelector('.module-header').setAttribute('aria-expanded', String(!closed));
    },

    updateProgress() {
        const overall = AppState.getOverallProgress();
        const progressFill = document.getElementById('overall-progress');
        const progressText = document.getElementById('progress-text');

        if (progressFill) progressFill.style.width = `${overall}%`;
        if (progressText) progressText.textContent = `${overall}% Complete`;

        // Update module progress indicators
        CURRICULUM.modules.forEach(mod => {
            const modProgress = AppState.getModuleProgress(mod.id);
            const el = document.querySelector(`.module-group[data-module="${mod.id}"] .module-progress`);
            if (el) el.textContent = `${modProgress}%`;
        });

        // Update lesson indicators
        document.querySelectorAll('.lesson-link').forEach(link => {
            const modId = parseInt(link.dataset.module);
            const lesId = parseInt(link.dataset.lesson);
            const done = AD.isLessonDone(modId, lesId);
            link.classList.toggle('completed', done);
            const indicator = link.querySelector('.lesson-indicator');
            if (indicator) indicator.textContent = done ? '✓' : '○';
        });

        // Update mark complete button
        const markBtn = document.getElementById('mark-complete');
        if (markBtn && AppState.currentModule && AppState.currentLesson !== null) {
            const done = AD.isLessonDone(AppState.currentModule, AppState.currentLesson);
            markBtn.textContent = done ? 'Mark Incomplete' : 'Mark Complete';
            markBtn.classList.toggle('done', done);
        }
    },

    bindSearch() {
        const input = document.getElementById('search-input'), site = document.getElementById('search-site');
        if (!input) return;
        // A title holds 48 V with an unbreakable space and 4-20 mA with an invisible mark after the hyphen. A reader types neither.
        const plain = text => text.toLowerCase().replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
        let open = null; // the modules that were open before the search

        input.addEventListener('input', () => {
            const query = plain(input.value), groups = [...document.querySelectorAll('.module-group')];
            if (query && !open) open = groups.filter(group => !group.classList.contains('collapsed'));
            document.querySelectorAll('.lesson-link').forEach(link => {
                const title = plain(link.querySelector('.lesson-title').textContent);
                link.style.display = (!query || title.includes(query)) ? '' : 'none';
            });
            groups.forEach(group => {
                const visibleLessons = group.querySelectorAll('.lesson-link:not([style*="display: none"])');
                group.style.display = visibleLessons.length > 0 ? '' : 'none';
                // A match in a closed module would stay out of sight. Afterwards the menu is as it was.
                if (query) this.fold(group, visibleLessons.length === 0);
                else if (open) this.fold(group, !open.includes(group) && !group.querySelector('.lesson-link.active'));
            });
            if (!query) open = null;
            site.hidden = !query;
            const none = groups.every(group => group.style.display === 'none');
            site.textContent = (none ? 'No lesson title fits. ' : '') + 'Search the whole site for “' + input.value.trim() + '”';
        });
        site.addEventListener('click', () => EEStudy.find(input.value.trim()));
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !site.hidden) site.click(); });
    },

    setActiveLesson(moduleId, lessonId) {
        document.querySelectorAll('.lesson-link').forEach(link => {
            link.classList.remove('active');
        });
        const activeLink = document.querySelector(
            `.lesson-link[data-module="${moduleId}"][data-lesson="${lessonId}"]`
        );
        if (activeLink) {
            activeLink.classList.add('active');
            // Only the module of the open lesson stays open. A search keeps its own results open.
            const home = activeLink.closest('.module-group'), searching = document.getElementById('search-input').value.trim();
            document.querySelectorAll('#module-nav .module-group').forEach(group => { if (group === home || !searching) this.fold(group, group !== home); });
            this.showPlace();
        }
    },

    // Moves the list until the module of the open lesson is at its top and the lesson itself is in view.
    showPlace() {
        const list = document.getElementById('module-nav'), here = list && list.querySelector('.lesson-link.active');
        if (!here) return;
        const top = list.getBoundingClientRect().top, head = here.closest('.module-group').getBoundingClientRect().top - top;
        const low = here.getBoundingClientRect().bottom - top - list.clientHeight;
        list.scrollTop += low > head ? Math.min(here.getBoundingClientRect().top - top, low + list.clientHeight / 3) : head;
    }
};

// ===== ROUTER =====
const Router = {
    init() {
        this.installTimerScope();
        // Back and Forward place the reader themselves, see returnToPlace().
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        // Two quick Backs on a busy page send two events for one entry. The second would lose the place.
        window.addEventListener('hashchange', () => { if (!history.state || history.state.place !== this.place) this.handleRoute(); });
        // A reload starts this script again, so the places outlive it for as long as the tab is open.
        try { this.places = JSON.parse(sessionStorage.getItem('EE_places')) || {}; } catch (e) { /* storage is blocked */ }
        window.addEventListener('pagehide', () => {
            this.savePlace();
            try { sessionStorage.setItem('EE_places', JSON.stringify(this.places)); } catch (e) { /* storage is blocked */ }
        });

        // A fold near the lower edge opened below the screen, and the tap seemed to do nothing.
        document.getElementById('lesson-content').addEventListener('click', e => {
            const summary = e.target.closest && e.target.closest('summary'), fold = summary && summary.parentElement;
            // It opens after this event. A chart inside takes its size one frame later.
            if (fold && !fold.open) requestAnimationFrame(() => requestAnimationFrame(() => { if (fold.open) this.showAnswer(summary, fold); }));
        });

        // In a lab with the class lab-beside, a button changes the drawing and the sentence, and both can lie outside the screen.
        document.getElementById('lesson-content').addEventListener('click', e => {
            // A button that has just written its label again no longer contains the element that was tapped, so ask for the path of the tap.
            const tapped = e.composedPath().find(x => x.tagName === 'BUTTON'), lab = tapped && tapped.closest('.lab-beside, .bp-stage');
            // preventDefault() marks a button that moves the page itself, such as one that goes on to the next task.
            if (lab && !e.defaultPrevented && !tapped.closest('.lab-header')) this.showLab(tapped, lab);
        });

        // Clicking a link to the lesson you are ALREADY reading changes no
        // hash, so no hashchange fires and nothing above runs - the reader
        // clicks the highlighted sidebar entry and stays stranded wherever
        // they had scrolled to. Catch that one case here. Delegated, because
        // the sidebar, the path thread, the in-lesson nav and the floating
        // next button are all rebuilt at different times.
        document.addEventListener('click', (e) => {
            const a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
            if (!a) return;
            if (a.getAttribute('href') === window.location.hash) this.scrollToTop();
            // The Home link jumps to the top before the page changes, so keep the place now.
            else if (a.hash !== window.location.hash && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey) { this.savePlace(); this.landed = ''; }
        });

        this.handleRoute();
    },

    /**
     * Lesson scripts start animation loops - setInterval redraws, rAF loops,
     * chained setTimeouts. Nothing in a lesson ever tears them down, because
     * each lesson was written as though it owned the whole page. Once the
     * reader navigates on, those callbacks keep firing against a DOM that no
     * longer contains their canvas or their inputs, producing an endless
     * stream of "Cannot read properties of null" errors and burning CPU for
     * the rest of the session.
     *
     * Tag every timer with the navigation generation that created it, then
     * cancel the stale ones on the next lesson load.
     */
    installTimerScope() {
        if (this._timerScopeInstalled) return;
        this._timerScopeInstalled = true;

        const realSetInterval = window.setInterval;
        const realSetTimeout = window.setTimeout;
        const realRAF = window.requestAnimationFrame;
        const realClearInterval = window.clearInterval;
        const realClearTimeout = window.clearTimeout;
        const realCancelRAF = window.cancelAnimationFrame;

        let tracked = [];

        const track = (kind, id) => {
            tracked.push({ kind: kind, id: id, gen: Router.navGeneration });
            return id;
        };

        window.setInterval = function () {
            return track('interval', realSetInterval.apply(window, arguments));
        };
        window.setTimeout = function () {
            return track('timeout', realSetTimeout.apply(window, arguments));
        };
        window.requestAnimationFrame = function () {
            return track('raf', realRAF.apply(window, arguments));
        };

        this.clearStaleTimers = function () {
            const gen = Router.navGeneration;
            const keep = [];
            for (const t of tracked) {
                if (t.gen === gen) { keep.push(t); continue; }
                try {
                    if (t.kind === 'interval') realClearInterval(t.id);
                    else if (t.kind === 'timeout') realClearTimeout(t.id);
                    else realCancelRAF(t.id);
                } catch (e) { /* already fired or cancelled */ }
            }
            tracked = keep;
        };

        this.trackedTimerCount = function () { return tracked.length; };
    },

    /**
     * Wrap a lesson's inline script so its top-level declarations are local.
     *
     * Every lesson script is injected into the one shared global scope. Many
     * of them open with `const canvas = ...; const ctx = ...; const W = ...`,
     * so navigating from one such lesson to another throws
     *     SyntaxError: Identifier 'canvas' has already been declared
     * at parse time, and the entire second lesson's script never runs. That
     * is why some lessons render only when they are the first one opened.
     *
     * Wrapping in a function expression gives each lesson its own scope. The
     * catch is that markup calls handlers through inline on*= attributes,
     * which resolve against `window` - so any top-level function is
     * re-published there afterwards, preserving that contract.
     */
    scopeLessonScript(code) {
        if (!code || !code.trim()) return code;

        const names = new Set();
        const patterns = [
            /^[ \t]*(?:async[ \t]+)?function[ \t]+([A-Za-z_$][\w$]*)/gm,
            /^[ \t]*(?:const|let|var)[ \t]+([A-Za-z_$][\w$]*)[ \t]*=[ \t]*(?:async[ \t]*)?(?:function\b|\([^)]*\)[ \t]*=>)/gm
        ];
        for (const rx of patterns) {
            let m;
            while ((m = rx.exec(code)) !== null) names.add(m[1]);
        }

        const publish = Array.from(names)
            .map(n => `try { window[${JSON.stringify(n)}] = ${n}; } catch (e) {}`)
            .join('\n');

        return '(function () {\n' + code + '\n' + publish + '\n})();';
    },

    // Reduce a script src to a comparable key: lesson files reference the
    // shared assets as '../../assets/x.js' while index.html uses 'assets/x.js'.
    normalizeScriptSrc(src) {
        if (!src) return '';
        return String(src)
            .split('?')[0]
            .replace(/^(?:\.\.\/)+/, '')
            .replace(/^\.\//, '')
            .replace(/^\//, '');
    },

    /**
     * Put the reader at the top of the new page.
     *
     * This is less obvious than it looks, because the element that scrolls is
     * not the element the content goes into. #lesson-content is an ordinary
     * div with no overflow; the scroller is its parent <main id="content">,
     * which carries height:100vh and overflow-y:auto. renderPath() had been
     * setting scrollTop on #lesson-content for as long as it has existed,
     * which does exactly nothing, and renderLesson() never reset it at all.
     * The symptom: open a lesson from halfway down a long one and you land
     * halfway down the new one, usually mid-sentence.
     *
     * Both the container and the window are reset, because which one scrolls
     * depends on the viewport - the phone layout drops the fixed height so the
     * document itself scrolls - and resetting one that is already at zero is
     * free.
     */
    scrollToTop() {
        const main = document.getElementById('content');
        // Safari carries the glide of a swipe over to the next page, which then opens partway down. A box that cannot scroll for one frame ends the glide.
        // Back still finds its place: returnToPlace() watches the size of the page, and its first call comes after this frame.
        if (main) { main.style.overflowY = 'hidden'; main.scrollTop = 0; requestAnimationFrame(() => { main.style.overflowY = ''; main.scrollTop = 0; }); }
        if (window.scrollTo) window.scrollTo(0, 0);
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
    },

    /**
     * Back and Forward return the reader to the place they left, with the same
     * answers open. Every history entry has an id. An entry without one is a
     * new page, so it starts at the top.
     *
     * A place is a landmark on the page and its height on the screen. A scroll
     * distance alone would drift, because formulas and figures change the
     * height of a lesson after it has loaded.
     */
    places: {},
    place: '',
    landed: '',
    returning: null,

    pageRoot() {
        return document.body.classList.contains('reading-course')
            ? document.getElementById('lesson-content') : document.querySelector('#workbench .emain');
    },

    // A desktop lesson scrolls inside #content. Every other page scrolls the document.
    scrollerOf(root) {
        const pane = document.getElementById('content');
        return pane.contains(root) && getComputedStyle(pane).overflowY !== 'visible' ? pane : document.scrollingElement;
    },

    /**
     * Bring the end of an answer into view after a tap, and move the page no further than that.
     * Nothing moves if the whole answer is on the screen. The tapped element never leaves the screen at the top.
     * Only where hints or other rows stand between the two, the first line of `verdict` counts more than the tapped element.
     */
    showAnswer(tapped, end, verdict) {
        // In the next frame, because another part of the page can still add a button or a line to the answer.
        requestAnimationFrame(() => {
            const pane = this.scrollerOf(tapped), box = pane === document.scrollingElement ? null : pane.getBoundingClientRect();
            const top = box ? Math.max(0, box.top) : 0, bottom = box ? Math.min(innerHeight, box.bottom) : innerHeight;
            const last = end.getBoundingClientRect(), fab = document.getElementById('next-lesson-fab'), arrow = fab && !fab.hidden && fab.getBoundingClientRect();
            // A page that has to move anyway also keeps the last lines above the round arrow.
            const free = arrow && arrow.left < last.right ? Math.min(bottom, arrow.top) : bottom;
            const by = this.answerDistance(tapped.getBoundingClientRect().top - top, last.bottom - top, bottom - top, free - top, verdict ? verdict.getBoundingClientRect().top - top + 48 : 0);
            if (by > 0) pane.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
    },

    // All in pixels from the top of the view: the tapped element, the end of the answer, the lower edge, the place above the round arrow, and the end of the first line.
    answerDistance(tapped, end, edge, free, first = 0) {
        const gap = 8;
        return end <= edge ? 0 : Math.max(0, Math.min(end + gap - free, Math.max(tapped - gap, first + gap - free)));
    },

    /**
     * After a tap on a button of a lab, bring its sentence and its drawing into view. The page moves no further than that.
     * If the screen is too low for both, the tapped button counts first, then the sentence, then the drawing.
     * data-answer marks the part of a high drawing that counts.
     */
    showLab(tapped, lab) {
        requestAnimationFrame(() => {
            const say = lab.querySelector('[aria-live]'), parts = [...lab.querySelectorAll('[data-answer]')];
            if (!say || !tapped.isConnected) return;
            const pane = this.scrollerOf(lab), box = pane === document.scrollingElement ? null : pane.getBoundingClientRect();
            const top = box ? Math.max(0, box.top) : 0, bottom = box ? Math.min(innerHeight, box.bottom) : innerHeight;
            // Of two pictures, the one in view is enough. Otherwise the last one explains the step.
            const drawing = parts.find(e => { const r = e.getBoundingClientRect(); return r.top >= top && r.bottom <= bottom; }) || parts.pop() || lab.querySelector('.lab-drawing, .ga-step-picture, .lc-view');
            const range = document.createRange(), side = say.closest('.lc-side'), from = tapped.getBoundingClientRect(), room = say.getBoundingClientRect();
            range.selectNodeContents(say);
            const words = range.getBoundingClientRect(), picture = drawing ? drawing.getBoundingClientRect() : words;
            // Beside a high drawing, this column stays on the screen until the lab ends.
            const travel = side ? Math.max(0, side.parentElement.getBoundingClientRect().bottom - side.getBoundingClientRect().bottom - 16) : 0, stays = e => side && side.contains(e) ? travel : 0;
            // The box of the sentence keeps room for the longest one. So the page moves once and not again at each longer sentence.
            const first = Math.min(words.top, picture.top), end = words.bottom > bottom && room.bottom - first <= bottom - top ? room.bottom : words.bottom, last = Math.max(end, picture.bottom);
            // Up to 8 px of air above and below, less where the screen is just high enough.
            const air = (from, to) => Math.max(0, Math.min(8, (bottom - top - to + from) / 2)), gap = air(first, last);
            const edge = last - first <= bottom - top ? gap : air(Math.min(words.top, from.top), Math.max(end, from.bottom));
            let by = last > bottom ? last + gap - bottom : first < top ? Math.min(0, Math.max(first - gap - top, last + gap - bottom)) : 0;
            const keep = (low, high) => {
                if (low > bottom + by) by = low + edge - bottom;
                if (high < top + by) by = Math.min(by, Math.max(high - edge - top, Math.min(0, high - top)));
            };
            keep(end, words.top + stays(say));
            keep(from.bottom, from.top + stays(tapped));
            if (Math.abs(by) >= 1) pane.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
    },

    landmarks(root) {
        return [...root.querySelectorAll('h1,h2,h3,h4,h5,p,li,tr,summary,figure')];
    },

    savePlace() {
        const root = this.pageRoot();
        // A page that never finished loading has no place worth keeping.
        if (!root || !this.place || this.landed !== this.place) return;
        const all = this.landmarks(root), y = this.scrollerOf(root).scrollTop;
        const at = y > 0 ? all.findIndex(e => e.getClientRects().length && e.getBoundingClientRect().top >= 80) : -1;
        this.places[this.place] = {
            y, at, text: at < 0 ? '' : all[at].textContent.slice(0, 60),
            top: at < 0 ? 0 : all[at].getBoundingClientRect().top,
            open: [...root.querySelectorAll('details')].map(d => d.open)
        };
    },

    // The reader goes on to a new page. Returns the id for its history entry.
    turnPage() {
        this.savePlace();
        this.returning = null;
        this.place = this.landed = Date.now().toString(36) + '-' + Object.keys(this.places).length;
        return this.place;
    },

    returnToPlace(root) {
        const back = this.returning, place = this.landed = this.place;
        this.returning = null;
        if (!root || !back) return;
        let opened = false;
        const settle = () => {
            const folds = [...root.querySelectorAll('details')];
            if (!opened && folds.length === back.open.length) {
                opened = true;
                folds.forEach((d, i) => { if (d.open !== back.open[i]) d.open = back.open[i]; });
            }
            const all = this.landmarks(root), same = e => e && e.textContent.slice(0, 60) === back.text && e.getClientRects().length;
            const mark = back.at < 0 ? null : same(all[back.at]) ? all[back.at] : all.find(same), pane = this.scrollerOf(root);
            if (mark) pane.scrollTop += mark.getBoundingClientRect().top - back.top;
            else pane.scrollTop = back.y;
        };
        // The page can still grow for a moment. Hold the place until the reader takes over.
        const signs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
        const watch = new ResizeObserver(() => { if (this.place === place) settle(); else stop(); });
        const stop = () => { watch.disconnect(); signs.forEach(s => window.removeEventListener(s, stop, true)); };
        signs.forEach(s => window.addEventListener(s, stop, { capture: true, passive: true }));
        settle();
        watch.observe(root);
        setTimeout(stop, 4000);
    },

    handleRoute() {
        const known = history.state && history.state.place;
        if (known) {
            this.savePlace();
            this.returning = known !== this.place && this.places[known] || null;
            this.place = known;
        } else {
            this.turnPage();
            this.landed = '';
            try { history.replaceState({ ...history.state, place: this.place }, ''); } catch (e) { /* a file opened from disk */ }
        }
        const hash = window.location.hash.slice(1);
        if (window.EEStudy && EEStudy.route(hash)) { this.returnToPlace(this.pageRoot()); return; }
        if (!hash) {
            this.showWelcome();
            return;
        }

        if (hash === 'path') {
            this.showPath();
            return;
        }

        const match = hash.match(/^module-(\d+)\/lesson-(\d+)$/);
        if (match) {
            const moduleId = parseInt(match[1]);
            const lessonId = parseInt(match[2]);
            this.loadLesson(moduleId, lessonId);
        } else {
            this.showWelcome();
        }
    },

    /**
     * The ordered spine, as opposed to the sidebar's topic catalogue. See
     * assets/learning-path.js for why the two differ and which one is the
     * teaching order.
     */
    showPath() {
        const content = document.getElementById('lesson-content');
        if (!content || !window.LEARNING_PATH) return;

        this.navGeneration++;
        if (this.clearStaleTimers) this.clearStaleTimers();
        WidgetFactory.destroyAll();
        // The arrow to the next lesson belongs to the lesson that was open before.
        this.updateNextFab(null, null);

        document.getElementById('breadcrumb').innerHTML =
            '<span class="breadcrumb-module">Learning path</span>';

        const { lessons: done, exercises: answers } = AD.getProgress();
        const total = LEARNING_PATH.total();
        let complete = 0;
        LEARNING_PATH.steps().forEach(s => {
            if (s.ref && done['m' + s.ref[0] + 'l' + s.ref[1]]) complete++;
        });

        const esc = (s) => String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        // Where "start reading" actually goes: the first step that has a lesson
        // behind it, and the next unfinished one if any progress exists.
        const nextStep = LEARNING_PATH.next(done, answers);
        const resuming = complete > 0 && !done['m' + nextStep.ref[0] + 'l' + nextStep.ref[1]];
        const ctaHref = `#module-${nextStep.ref[0]}/lesson-${nextStep.ref[1]}`;
        const ctaTitle = esc(nextStep.title);

        // The explanation of WHY the order is what it is used to be three
        // paragraphs at the top, ahead of anything you could click. It is worth
        // reading once and never again, so it now sits behind a disclosure and
        // the first thing on the page is the way in.
        let html = `
            <div class="card path-hero">
                <h2>The learning path</h2>
                <p class="path-hero-sub">Four semesters, ${total} steps, in the order that
                makes each one make sense.</p>

                <a class="path-cta" href="${ctaHref}">
                    <span class="path-cta-kicker">${resuming ? 'Next unfinished step' : 'Start here'}</span>
                    <span class="path-cta-title">${ctaTitle}</span>
                    <span class="path-cta-go">Read it &rarr;</span>
                </a>
                ${nextStep.stageId === 'first-circuits' ? `<p class="path-progress">Already know simple circuits?
                <a href="#module-1/lesson-1">Start with the ideal amplifier</a>.</p>` : ''}

                <p class="path-progress"><strong>${complete} of ${total} steps
                complete${LEARNING_PATH.todo().length
                    ? `, ${LEARNING_PATH.todo().length} still to write`
                    : ''}.</strong> Follow the steps below from top to bottom, or open any
                lesson from Lessons.</p>

                <details class="path-why">
                    <summary>Why this order, and not the traditional one</summary>
                    <p>Two semesters cover Electronics I and II as those courses are actually
                    taught; the other two go past them, into the design judgment, real parts
                    and bench work a first pass never has room for.</p>
                    <p>A standard Electronics I opens on semiconductor physics and spends weeks
                    inside the device before you build anything. Here the ideal op-amp comes
                    right after simple circuits, because you can use one long before you can explain
                    one. The transistor comes later, as the answer to &ldquo;how was that
                    built&rdquo;. The physics is in stage 1.6, where it explains something you have
                    already used.</p>
                </details>
            </div>`;

        // Grouped by semester, because the shape of the thing is four terms and
        // a flat list of fifteen stages hides that.
        LEARNING_PATH.SEMESTERS.forEach(sem => {
            const stages = LEARNING_PATH.stagesFor(sem.id);
            const semSteps = LEARNING_PATH.steps().filter(s => s.semester === sem.id);
            const semDone = semSteps.filter(s => s.ref && done['m' + s.ref[0] + 'l' + s.ref[1]]).length;
            const semTodo = semSteps.filter(s => !s.ref).length;

            html += `<div class="card semester-head">
                <h2>Semester ${sem.id}: ${esc(sem.title)}</h2>
                <p class="lesson-description">${esc(sem.blurb)}</p>
                <p class="path-step-earns">${semSteps.length} steps &middot;
                   ${semDone} complete${semTodo ? ` &middot; ${semTodo} still to write` : ''}</p>
            </div>`;

            stages.forEach((stage, si) => {
                html += `<div class="card">
                    <h3>${sem.id}.${si + 1} &nbsp; ${esc(stage.title)}</h3>
                    <p class="lesson-description">${esc(stage.blurb)}</p>
                    <ol class="path-steps">`;

                stage.steps.forEach(step => {
                    const isDone = step.ref && done['m' + step.ref[0] + 'l' + step.ref[1]];
                    const href = step.ref ? `#module-${step.ref[0]}/lesson-${step.ref[1]}` : null;
                    // A step with no lesson behind it is shown, not hidden: the
                    // syllabus is the plan, and its gaps are part of the plan.
                    const tag = step.ref
                        ? `<span class="topic-tag">M${step.ref[0]}&middot;${step.ref[1]}</span>`
                        : `<span class="topic-tag is-todo">not yet written</span>`;

                    // The WHOLE step is the click target, not a few words of it.
                    // A row that looks like a row and behaves like a link is the
                    // commonest UI failure in an index like this.
                    const inner = `
                        <span class="path-step-head">${isDone ? '&#10003; ' : ''}<span class="path-step-title">${esc(step.title)}</span> ${tag}</span>
                        <span class="path-step-earns">${esc(step.earns)}</span>
                        ${href ? '<span class="path-step-go" aria-hidden="true">&rarr;</span>' : ''}`;

                    html += `<li class="path-step${isDone ? ' is-done' : ''}${step.ref ? '' : ' is-todo'}">`
                        + (href
                            ? `<a class="path-step-link" href="${href}">${inner}</a>`
                            : `<span class="path-step-link is-todo">${inner}</span>`)
                        + `</li>`;
                });

                html += `</ol></div>`;
            });
        });

        const welcomeCard = content.querySelector('.welcome-card');
        if (welcomeCard) welcomeCard.style.display = 'none';
        content.innerHTML = html;
        this.scrollToTop();
        this.returnToPlace(content);
    },

    showWelcome() {
        if (window.EEStudy) { EEStudy.route(''); return; }
        // Keep welcome screen visible
        const content = document.getElementById('lesson-content');
        if (content) {
            const welcomeCard = content.querySelector('.welcome-card');
            if (welcomeCard) {
                welcomeCard.style.display = 'block';
            }
        }
        document.getElementById('breadcrumb').innerHTML = '';
        // No lesson open, so there is nothing to go on to.
        this.updateNextFab(null, null);
    },

    // Incremented on every lesson load. Deferred work captures the value and
    // bails out if it no longer matches, so a handler queued for one lesson
    // never runs against the next lesson's DOM.
    navGeneration: 0,

    /**
     * Typeset the TeX in a freshly injected lesson.
     *
     * MathJax may still be downloading when the first lesson lands, so this
     * retries briefly rather than silently doing nothing - the failure mode
     * otherwise is a lesson that shows raw \frac{}{} on a fast navigation and
     * renders correctly on reload, which is maddening to debug.
     */
    typesetMath(root, attempt) {
        attempt = attempt || 0;
        const gen = this.navGeneration;
        if (!window.MathJax || !MathJax.typesetPromise) {
            if (attempt < 40) setTimeout(() => this.typesetMath(root, attempt + 1), 150);
            return;
        }
        if (MathJax.typesetClear) {
            try { MathJax.typesetClear([root]); } catch (e) {}
        }
        MathJax.typesetPromise([root]).catch(err => {
            // A malformed macro in one lesson must not stop the page.
            console.warn('MathJax: ' + (err && err.message ? err.message : err));
        }).then(() => {
            // If the reader navigated away mid-typeset, the work was wasted
            // but harmless; nothing to undo.
            if (gen !== this.navGeneration) return;
        });
    },

    loadLesson(moduleId, lessonId) {
        this.navGeneration++;
        if (this.clearStaleTimers) this.clearStaleTimers();
        const module = CURRICULUM.getModule(moduleId);
        const lesson = CURRICULUM.getLesson(moduleId, lessonId);

        if (!module || !lesson) {
            this.showWelcome();
            return;
        }

        // Update state
        AppState.setCurrentLocation(moduleId, lessonId);
        Navigation.setActiveLesson(moduleId, lessonId);
        Navigation.updateProgress();

        // Update breadcrumb
        const topic = window.topicOfLesson && window.topicOfLesson(module.id, lesson.id);
        document.getElementById('breadcrumb').innerHTML = `
            ${topic ? `<a class="breadcrumb-topic" href="${topic.href}">${topic.name}</a> <span class="breadcrumb-sep">›</span>` : ''}
            ${topic ? `<a class="breadcrumb-module" href="${topic.module}">Module ${module.id}: ${module.title}</a>` : `<span class="breadcrumb-module">Module ${module.id}: ${module.title}</span>`}
            <span class="breadcrumb-sep">›</span>
            <span class="breadcrumb-lesson">${lesson.title}</span>
        `;

        // Destroy existing widgets
        WidgetFactory.destroyAll();

        // Load lesson content
        this.updateNextFab(module, lesson);
        this.renderLesson(module, lesson);
    },

    renderLesson(module, lesson) {
        const content = document.getElementById('lesson-content');
        const lessonFile = `lessons/module-${String(module.id).padStart(2, '0')}/lesson-${String(lesson.id).padStart(2, '0')}.html`;

        // Try to load lesson content via XMLHttpRequest (works in most browsers with file://)
        const requestGeneration = this.navGeneration;
        const xhr = new XMLHttpRequest();
        xhr.onreadystatechange = () => {
            if (Router.navGeneration !== requestGeneration) return;
            if (xhr.readyState === 4) {
                let lessonHtml = '';

                if (xhr.status === 200 || xhr.status === 0) {
                    // Status 0 is common for file:// protocol
                    const responseText = xhr.responseText;
                    if (responseText && responseText.trim().length > 0) {
                        lessonHtml = responseText;
                    }
                }

                // If no content loaded, show instructions
                if (!lessonHtml) {
                    lessonHtml = `
                        <div class="card lesson-header">
                            <h2>${lesson.title}</h2>
                            <p class="lesson-description">${lesson.description}</p>
                            <div class="lesson-topics">
                                ${lesson.topics.map(t => `<span class="topic-tag">${t}</span>`).join('')}
                            </div>
                        </div>
                        <div class="card">
                            <h3>Browser Security Notice</h3>
                            <div class="warn">
                                <strong>Local File Access Blocked:</strong> Your browser's security policy prevents loading local files directly.
                                <br><br>
                                <strong>Solution:</strong> Run a local web server:
                                <ol style="margin-top: 10px;">
                                    <li>Open Command Prompt in this folder</li>
                                    <li>Run: <code>python -m http.server 8000</code></li>
                                    <li>Open: <a href="http://localhost:8000" target="_blank">http://localhost:8000</a></li>
                                </ol>
                            </div>
                        </div>
                    `;
                }

                // Add navigation buttons
                // The path thread goes FIRST: what this rests on, before the
                // reader starts reading what rests on it.
                lessonHtml = this.renderPathThread(module, lesson) + lessonHtml;
                lessonHtml += this.renderPathNext(module, lesson) + this.renderLessonNav(module, lesson);

                content.innerHTML = lessonHtml;
                this.scrollToTop();

                // Execute any scripts in the loaded content.
                //
                // Lessons are fragments injected into this page, but several were
                // authored as standalone documents and still carry their own
                // <script src> tags for the shared assets. Re-running those files
                // redeclares their top-level bindings (const AD, class BaseWidget,
                // const SchematicLib), which throws
                //     SyntaxError: Identifier 'AD' has already been declared
                // and aborts the rest of that tag - silently breaking the lesson's
                // widgets. Skip any external script this page has already loaded.
                // Seeded from the page's own scripts, and from every external
                // script any earlier lesson already injected. The second half
                // matters for CDN libraries: nine lessons carry their own
                // MathJax tag, and MathJax v3 throws when a second copy loads
                // over the first. Because it is cross-origin the browser
                // reports only an opaque "Script error.", which is why this
                // was invisible until every lesson was swept.
                Router.injectedScriptSrc = Router.injectedScriptSrc || new Set();
                const loadedSrc = new Set(Router.injectedScriptSrc);
                Array.prototype.forEach.call(
                    document.querySelectorAll('head script[src], body > script[src]'),
                    s => loadedSrc.add(Router.normalizeScriptSrc(s.getAttribute('src')))
                );

                // Lessons authored as standalone pages defer their setup to
                //     document.addEventListener('DOMContentLoaded', ...)
                // or window 'load'. Both events fired long before this fragment
                // was injected, so those handlers would never run and the
                // lesson's canvases would stay blank. While the lesson's scripts
                // execute, redirect such registrations to run on the next tick -
                // by which point the lesson markup is already in the DOM, which
                // is the condition those handlers were actually waiting for.
                const realDocAdd = document.addEventListener;
                const realWinAdd = window.addEventListener;
                const gen = Router.navGeneration;
                const runSoon = fn => setTimeout(() => {
                    // The reader navigated on before this fired; the elements
                    // this handler expects are gone.
                    if (Router.navGeneration !== gen) return;
                    try {
                        fn.call(document, new Event('DOMContentLoaded'));
                    } catch (err) {
                        console.error('Lesson init failed:', err);
                    }
                }, 0);

                document.addEventListener = function (type, fn, opts) {
                    if (type === 'DOMContentLoaded' && typeof fn === 'function') {
                        return runSoon(fn);
                    }
                    return realDocAdd.call(document, type, fn, opts);
                };
                window.addEventListener = function (type, fn, opts) {
                    if ((type === 'load' || type === 'DOMContentLoaded') && typeof fn === 'function') {
                        return runSoon(fn);
                    }
                    return realWinAdd.call(window, type, fn, opts);
                };

                const scripts = content.querySelectorAll('script');
                scripts.forEach(oldScript => {
                    const rawSrc = oldScript.getAttribute('src');
                    if (rawSrc) {
                        const key = Router.normalizeScriptSrc(rawSrc);
                        if (loadedSrc.has(key)) {
                            oldScript.parentNode.removeChild(oldScript);
                            return;
                        }
                        loadedSrc.add(key);
                        Router.injectedScriptSrc.add(key);
                    }
                    const newScript = document.createElement('script');
                    if (oldScript.src) {
                        newScript.src = oldScript.src;
                    } else {
                        newScript.textContent = Router.scopeLessonScript(oldScript.textContent);
                    }
                    oldScript.parentNode.replaceChild(newScript, oldScript);
                });

                setTimeout(() => {
                    document.addEventListener = realDocAdd;
                    window.addEventListener = realWinAdd;
                }, 0);

                // Re-typeset the TeX in the lesson just injected. MathJax is
                // loaded once by index.html and told not to typeset at
                // startup, because at that point the lesson pane is empty -
                // every lesson arrives later, by XHR.
                Router.typesetMath(content);

                // Wire up any inline checkpoints. Markup-driven, so a lesson
                // only writes HTML and never has to construct a widget.
                if (Number(module.id) === 27 && window.GridArt && window.ComponentModels) GridArt.installSymbolGuide(content);
                if (window.Checkpoints) window.Checkpoints.scan(content);
                if (window.ResponseLabs) window.ResponseLabs.mount(content, module.id, lesson.id);

                this.introduceSimulator(content);

                // After the scripts, because they build the step figures.
                this.clearLessonFigures(content);
                this.watchWideTables(content);

                // Normalize manual SVG schematics (supply rails, etc.)
                if (window.SchematicNormalizer) {
                    window.SchematicNormalizer.run(content);
                    setTimeout(() => window.SchematicNormalizer.run(content), 50);
                    setTimeout(() => window.SchematicNormalizer.run(content), 250);
                }

                // Lines must not move after the page has gone back to its old place.
                if (window.UnitSpaces) window.UnitSpaces.run(content);

                this.returnToPlace(content);
            }
        };

        try {
            // Cache-bust the fetch.
            //
            // Lessons are fetched by XHR, and a static host - GitHub Pages
            // included - serves them with ordinary caching headers. So after
            // an update a returning reader keeps getting the OLD lesson from
            // cache while the assets around it are new, which shows up as a
            // lesson referring to figures that no longer exist. A hard refresh
            // fixes it, but nobody should have to know that.
            //
            // BUILD_ID changes whenever the course is rebuilt, so the URL
            // changes with it and the browser refetches exactly once per
            // release rather than on every navigation.
            xhr.open('GET', lessonFile + (window.BUILD_ID ? '?v=' + window.BUILD_ID : ''), true);
            xhr.send();
        } catch (e) {
            // Fallback for strict CORS - show placeholder
            content.innerHTML = `
                <div class="card lesson-header">
                    <h2>${lesson.title}</h2>
                    <p class="lesson-description">${lesson.description}</p>
                    <div class="lesson-topics">
                        ${lesson.topics.map(t => `<span class="topic-tag">${t}</span>`).join('')}
                    </div>
                </div>
                <div class="card">
                    <div class="warn">
                        <strong>Note:</strong> Your browser blocks local file loading.
                        Try opening with a local server: <code>python -m http.server 8000</code>
                    </div>
                </div>
            ` + this.renderLessonNav(module, lesson);
        }
    },

    /**
     * The incremental thread, made visible.
     *
     * A course is only cumulative if the reader can see what a lesson rests on
     * and what it pays for later. The syllabus already knows both - it is an
     * ordered spine - so this reads them straight out of it rather than asking
     * 368 lessons to declare their own prerequisites, which would rot the first
     * time anything moved.
     *
     * Returns '' for a lesson that is not on the path; those are reference
     * material rather than steps, and inventing a prerequisite for them would
     * be a lie.
     */
    renderPathThread(module, lesson) {
        if (!window.LEARNING_PATH) return '';
        const steps = LEARNING_PATH.steps();
        const i = steps.findIndex(s => s.ref && s.ref[0] === module.id && s.ref[1] === lesson.id);
        if (i === -1) return '';

        const here = steps[i];
        const prev = here.rests === undefined ? steps[i - 1]
            : here.rests && steps.find(s => s.ref && s.ref.join() === here.rests.join());
        const next = i < steps.length - 1 ? steps[i + 1] : null;
        const link = s => s.ref
            ? `<a href="#module-${s.ref[0]}/lesson-${s.ref[1]}">${s.title}</a>`
            : `<span class="thread-todo">${s.title}</span>`;

        let html = '<div class="path-thread">';
        html += `<div class="thread-where">Step ${here.position} of ${LEARNING_PATH.total()}` +
                ` &middot; <a href="#path">${here.stageTitle}</a></div>`;
        html += '<div class="thread-rows">';
        if (prev) {
            html += `<div class="thread-row"><span class="thread-label">Rests on</span>` +
                    `<span class="thread-body">${link(prev)}</span></div>`;
        }
        if (here.earns) {
            html += `<div class="thread-row is-here"><span class="thread-label">You get</span>` +
                    `<span class="thread-body">${here.earns}</span></div>`;
        }
        if (next) {
            html += `<div class="thread-row"><span class="thread-label">Leads to</span>` +
                    `<span class="thread-body">${link(next)}</span></div>`;
        }
        html += '</div></div>';
        return html;
    },

    /** The links at the foot follow the module. This line is for a reader of the learning path, when it goes on somewhere else. */
    renderPathNext(module, lesson) {
        if (!window.LEARNING_PATH) return '';
        const steps = LEARNING_PATH.steps(), i = steps.findIndex(s => s.ref && s.ref[0] === module.id && s.ref[1] === lesson.id);
        const next = i === -1 ? null : steps.slice(i + 1).find(s => s.ref), foot = this.nextFrom(module, lesson);
        const href = next && `#module-${next.ref[0]}/lesson-${next.ref[1]}`;
        if (!next || (foot && foot.href === href)) return '';
        return `<p class="path-next">The learning path goes on with <a href="${href}">Lesson ${next.ref.join('-')}, ${next.title}</a>.</p>`;
    },

    /**
     * Where "next" goes from here: the next lesson in this module, then the first
     * lesson of the next module of the same topic, and at the end of the topic its page.
     * First Circuits is the start of the course, so it leads on to Module 1.
     * Without the topics of assets/study.js the next module by number follows.
     *
     * Factored out because two things need it - the nav strip at the foot of a
     * lesson and the floating arrow - and they must never disagree about what
     * comes next.
     */
    nextFrom(module, lesson) {
        const i = module.lessons.findIndex(l => l.id === lesson.id);
        if (i !== -1 && i < module.lessons.length - 1) {
            const n = module.lessons[i + 1];
            return { href: `#module-${module.id}/lesson-${n.id}`, title: n.title, sameModule: true };
        }
        const way = module.id !== 33 && window.wayOfTopic && window.wayOfTopic(module.id);
        if (way) {
            const on = CURRICULUM.modules.find(m => m.id === way.next);
            return on ? { href: `#module-${on.id}/lesson-${on.lessons[0].id}`, title: on.lessons[0].title, sameModule: false, topic: way.name }
                : { href: way.href, title: 'All lessons in ' + way.name, sameModule: false, end: true };
        }
        return this.nextByNumber(module);
    },

    /** The first lesson of the module with the next number. Returns null at the very end of the course. */
    nextByNumber(module) {
        const mi = CURRICULUM.modules.findIndex(m => m.id === module.id);
        // First Circuits is the last module of the catalogue and the first stage of the path.
        const nm = CURRICULUM.modules.filter(m => m.id !== 33)[module.id === 33 ? 0 : mi + 1];
        if (mi !== -1 && nm) {
            const first = nm.lessons[0];
            if (first) {
                return { href: `#module-${nm.id}/lesson-${first.id}`,
                         title: first.title, sameModule: false, id: nm.id, module: nm.title };
            }
        }
        return null;
    },

    /**
     * The floating next-lesson control.
     *
     * Reading a lesson end to end and then having to go back to the sidebar to
     * continue is the wrong shape for a course that is meant to be read in
     * order. This keeps the next step one thumb away at all times, which
     * matters most on a phone where the sidebar is behind a hamburger.
     */
    /** On a phone each table scrolls on its own. Mark those that are wider than their room, so the stylesheet can say so.
        A long formula first gets smaller letters, down to 13 px. */
    watchWideTables(content) {
        if (this.wideTables) this.wideTables.forEach(observer => observer.disconnect());
        this.wideTables = null;
        if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return;
        let queued = false;
        const mark = () => {
            queued = false;
            // A phone gives a cell with a sentence in it a wider column.
            for (const cell of content.querySelectorAll('td:not([colspan])')) cell.toggleAttribute('data-long', cell.textContent.trim().length > 70);
            // Read every width first, then write, so that the page is laid out once.
            // On a phone the table scrolls. On a wider screen the box around it does.
            const wide = [...content.querySelectorAll('table, .table-wrap')].map(box =>
                [box, box.scrollWidth > box.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(box).overflowX)]);
            const formulas = [...content.querySelectorAll('mjx-container[display="true"]')].map(box => {
                const math = box.querySelector('mjx-math'), fit = Number(box.dataset.fit || 1);
                const full = math ? math.getBoundingClientRect().width / fit : 0, least = Math.min(1, 13 / (parseFloat(getComputedStyle(box).fontSize) / fit));
                return [box, fit, full, full ? Math.max(least, Math.min(1, Math.floor(100 * box.clientWidth / full) / 100)) : 1];
            });
            for (const [box, on] of wide) box.toggleAttribute('data-wide', on);
            for (const [box, old, full, fit] of formulas) {
                box.toggleAttribute('data-wide', Math.round(full * fit) > box.clientWidth + 1);
                if (fit === old || (fit > old && fit - old < 0.02)) continue;
                if (!box.dataset.size) box.dataset.size = box.style.fontSize || '100%';
                box.dataset.fit = fit;
                box.style.fontSize = parseFloat(box.dataset.size) * fit + '%';
            }
        };
        const queue = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
        // The size changes with the window and with an opened box. A calculator writes a new table.
        this.wideTables = [new ResizeObserver(queue), new MutationObserver(queue)];
        this.wideTables[0].observe(content);
        this.wideTables[1].observe(content, { childList: true, subtree: true });
        queue();
    },

    // What can be tapped in a lesson. A formula listens for its own menu only.
    CONTROL: 'a[href], button, input, select, textarea, summary, label, [role="button"], [tabindex]:not([tabindex="-1"], mjx-container)',

    /**
     * What would a finger reach if the round arrow were not there, with 8 pixels to spare? tools/figure-browser-audit.js asks this too.
     * Comparing the boxes first is fast. Then a few places inside the overlap show whether the control is really there and not in a closed fold.
     * A part of a drawing that reacts to a tap has a role, or it shows it with its mouse pointer.
     */
    controlUnderArrow(content = document.getElementById('lesson-content')) {
        const fab = document.getElementById('next-lesson-fab'), arrow = fab.getBoundingClientRect();
        for (const e of content.querySelectorAll(this.CONTROL + ', svg, canvas')) {
            const box = e.getBoundingClientRect(), left = Math.max(box.left, arrow.left - 8), top = Math.max(box.top, arrow.top - 8);
            const width = Math.min(box.right, arrow.right + 8) - left, height = Math.min(box.bottom, arrow.bottom + 8) - top;
            if (width <= 0 || height <= 0) continue;
            const drawing = !e.matches(this.CONTROL), columns = Math.ceil(width / 14), rows = Math.ceil(height / 14);
            for (let i = 0.5; i < rows; i++) for (let k = 0.5; k < columns; k++) {
                const under = document.elementsFromPoint(left + width * k / columns, top + height * i / rows).find(x => !fab.contains(x));
                if (under && e.contains(under) && (!drawing || /pointer|grab|resize|move|crosshair/.test(getComputedStyle(under).cursor))) return true;
            }
        }
        return false;
    },

    /**
     * The round arrow lay on an answer field, and a tap there opened the next lesson.
     * So it steps aside as long as something that can be tapped lies under it, or
     * a figure with data-clear-navigation is on the screen, which stays free as a whole.
     * The regular previous and next links stay at the foot of every lesson.
     */
    /** A lesson that builds in Circuit Toy says what the program is and how to begin. A lesson with names of its own parts brings its own text. */
    introduceSimulator(content) {
        const named = e => /Circuit\s+Toy/.test(e.textContent);       // a line of the file can end between the two words
        if (/First time in Circuit Toy\?/.test(content.textContent)) return;
        const heading = [...content.querySelectorAll('h2, h3, h4')].find(named);
        // A link in the caption of a figure or in a table is no place for a fold: it would cut the sentence.
        const first = content.querySelector(':is(p, ol, ul) a[href*="/circuit_toy"]:not(figure *, table *)') || (heading && heading.nextElementSibling) || [...content.querySelectorAll('p')].find(named);
        if (!first) return;
        const after = first.closest('p, ol, ul') || first, help = document.createElement('details');
        help.className = 'toy-help';
        help.innerHTML = this.simulatorHelp([...content.querySelectorAll('th')].some(h => h.textContent.trim() === 'Connect'));
        after.after(help);
    },

    /** table: the lesson has a table that says where each part connects. Without one, it describes its circuit or names a ready-made one. */
    simulatorHelp(table) {
        const begin = '<summary>First time in Circuit Toy? How to begin on Windows</summary><p>It is a free program. Without a Windows PC, skip the building and read the steps. With one, ';
        const value = 'Click a part to change its value under <strong>Properties</strong>.</p><p>To see a voltage on the scope, press <strong>P</strong> and click a pin. Then press <strong>Run</strong>.</p>';
        return begin + (table
            ? 'press <strong>Ctrl+K</strong> and type the name of a part to place it. Press <strong>N</strong>, click a pin and type its node name from the table. Pins with the same name are connected. For ground, press <strong>G</strong> to place the symbol and <strong>W</strong> to wire it to the pin. '
            : 'see if the lesson names a ready-made circuit from the gallery. The gallery is the tab <strong>Circuits</strong> on the left. Click a circuit there, and it opens and runs.</p><p>To build a circuit yourself, press <strong>Ctrl+K</strong> and type the name of a part to place it. Press <strong>W</strong> and click two pins to wire them together, or press <strong>N</strong> and give both pins the same name. For ground, press <strong>G</strong> to place the symbol. ') + value;
    },

    clearLessonFigures(content) {
        const fab = document.getElementById('next-lesson-fab');
        if (!fab || fab.hidden || typeof IntersectionObserver === 'undefined') return;
        const panels = content.querySelectorAll('[data-clear-navigation]'), visible = new Set(), boxes = new Set(), stop = new AbortController();
        // The box around a chart can hold a table as well. Then the chart itself decides.
        const onScreen = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
        const onFigure = () => [...visible].some(e => !boxes.has(e) || [...e.querySelectorAll('.ga-scope')].some(onScreen));
        const onControl = () => this.controlUnderArrow(content);
        let queued = false, back = 0;
        const look = () => {
            queued = false;
            if (stop.signal.aborted) return;
            if (onFigure() || onControl()) {
                clearTimeout(back);
                back = 0;
                fab.classList.add('is-away');
            } else if (!back && fab.classList.contains('is-away')) {
                // It comes back when its place has been free for a moment. Otherwise it would blink while the page scrolls past a row of buttons.
                back = setTimeout(() => { back = 0; if (!stop.signal.aborted && !onFigure() && !onControl()) fab.classList.remove('is-away'); }, 300);
            }
        };
        const queue = () => { if (!queued) { queued = true; requestAnimationFrame(look); } };
        // A running animation changes the lesson in every frame, and one look takes 3 milliseconds or more on a slow phone.
        // So the page looks right after a change and then at most every 100 milliseconds. The last change is not lost.
        let pause = 0, again = false;
        const changed = () => {
            if (pause) { again = true; return; }
            queue();
            pause = setTimeout(() => { pause = 0; if (again) { again = false; changed(); } }, 100);
        };
        const observer = new IntersectionObserver(entries => {
            if (this.figureObserver !== observer) return;
            for (const entry of entries) {
                if (entry.isIntersecting) visible.add(entry.target);
                else visible.delete(entry.target);
            }
            queue();
        });
        this.figureObserver = observer;
        // The lesson scrolls, the window changes, a formula or an opened box moves the lines, or a lab draws itself again.
        document.addEventListener('scroll', queue, { capture: true, passive: true, signal: stop.signal });
        window.addEventListener('resize', queue, { signal: stop.signal });
        const size = new ResizeObserver(queue), change = new MutationObserver(changed);
        size.observe(content);
        change.observe(content, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
        this.freeArrow = () => { stop.abort(); clearTimeout(back); clearTimeout(pause); size.disconnect(); change.disconnect(); };
        queue();
        // A slider draws its chart again. The box around the chart stays, so watch that one.
        panels.forEach(panel => {
            const box = panel.matches('.ga-scope') && panel.parentElement.closest('[id]');
            if (box) boxes.add(box);
            observer.observe(box || panel);
        });
    },

    updateNextFab(module, lesson) {
        if (this.figureObserver) {
            this.figureObserver.disconnect();
            this.figureObserver = null;
        }
        if (this.freeArrow) this.freeArrow();
        this.freeArrow = null;
        const fab = document.getElementById('next-lesson-fab');
        if (!fab) return;
        fab.classList.remove('is-away');
        const next = module && lesson ? this.nextFrom(module, lesson) : null;
        if (!next) { fab.hidden = true; return; }
        fab.hidden = false;
        fab.href = next.href;
        fab.querySelector('.fab-title').textContent = next.title;
        fab.querySelector('.fab-kicker').textContent =
            next.sameModule ? 'Next lesson' : next.end ? 'End of the topic' : next.topic ? 'Next in ' + next.topic : 'Next: ' + next.module;
        fab.setAttribute('aria-label', next.end ? next.title : 'Next lesson: ' + next.title);
    },

    renderLessonNav(module, lesson) {
        const lessons = module.lessons;
        const currentIndex = lessons.findIndex(l => l.id === lesson.id);
        const prevLesson = currentIndex > 0 ? lessons[currentIndex - 1] : null;
        const next = this.nextFrom(module, lesson), way = window.wayOfTopic && window.wayOfTopic(module.id);

        // The module before this one: the one of the topic, or else the one by number.
        const moduleIndex = CURRICULUM.modules.findIndex(m => m.id === module.id);
        const numberedBefore = module.id === 33 ? null
            : moduleIndex > 0 ? CURRICULUM.modules[moduleIndex - 1]
            : CURRICULUM.modules.find(m => m.id === 33) || null;
        const prevModule = way && CURRICULUM.modules.find(m => m.id === way.before) || numberedBefore;

        // The floating arrow makes room for these two links, because it names the same lesson.
        let html = '<div class="lesson-nav" data-clear-navigation>';

        if (prevLesson) {
            html += `<a href="#module-${module.id}/lesson-${prevLesson.id}" class="nav-btn prev">
                ← ${prevLesson.title}
            </a>`;
        } else if (prevModule) {
            const lastLesson = prevModule.lessons[prevModule.lessons.length - 1];
            html += `<a href="#module-${prevModule.id}/lesson-${lastLesson.id}" class="nav-btn prev">
                ← ${prevModule.title}
            </a>`;
        } else {
            html += '<span class="nav-btn disabled">← Start</span>';
        }

        if (next) {
            html += `<a href="${next.href}" class="nav-btn next">
                ${next.topic ? 'Next in ' + next.topic + ': ' + next.title : next.module || next.title} →
            </a>`;
        } else {
            html += '<span class="nav-btn disabled">End →</span>';
        }

        html += '</div>';
        // For a reader who follows the numbers of the modules.
        const numbered = currentIndex === lessons.length - 1 ? this.nextByNumber(module) : null;
        if (numbered && numbered.href !== next.href) html += `<p class="path-next">Next module by number: <a href="${numbered.href}">Module ${numbered.id}, ${numbered.module}</a>.</p>`;
        if (!prevLesson && numberedBefore && numberedBefore !== prevModule) html += `<p class="path-next">Previous module by number: <a href="#module-${numberedBefore.id}/lesson-${numberedBefore.lessons.at(-1).id}">Module ${numberedBefore.id}, ${numberedBefore.title}</a>.</p>`;
        return html;
    }
};

// Expose globally
window.CURRICULUM = CURRICULUM;
window.AppState = AppState;
window.Navigation = Navigation;
window.Router = Router;
