# Signal, power and tolerance evidence

This covers Module 30 lessons 1-5 and Module 11 lessons 15-16. Nothing here was
measured on hardware. Each lesson says which figures come from a source, which
were simulated and which were calculated.

## Reproduce it

Run from the repository root:

```
python -X utf8 tools/run-link-power-ltspice.py --exe PATH_TO_LTSPICE_EXE
node tools/draw-result-charts.js
node tools/test-link-power.js
node tools/test-link-power-lessons.js
uv run docs/examples/rail-3v3-budget.py
```

The LTspice script needs NumPy and Matplotlib. The published run used LTspice
26.2.1 on Windows. `uv` installs what the last script needs.

## What checks what

| Part | Checked against |
|---|---|
| Dielectric loss | Loss per wavelength from the definition of loss tangent |
| Conductor loss | Wheeler's incremental-inductance rule, within 8% |
| Pulse response and eye | Exact RC pulse (within 0.02) and exact skin-effect step response (eye within 0.015) |
| Transmit filter | Gains worked out by hand for a published lab example, and the published figure for PCIe preset 7 |
| Peaking stage | Exact response of two RC sections, and LTspice (10 MHz to 100 GHz, and one 100 ps pulse) |
| Decision feedback | Every 10-bit pattern sent through the feedback loop, with and without a wrong decision |
| Repeater levels | Signal and noise powers added by hand |
| Error correction | A small block with every error pattern counted |
| Power network | A separate node-equation solver, and LTspice (1,201 points, 1 kHz to 1 GHz) |
| Tolerance | Hand-calculated corners, the standard deviation of an even spread, and 1,001 LTspice runs |
| Printed figures | Recalculated from the model and the saved LTspice data |

The load-step runs are repeated with half the time step. The script stops if the
two differ by more than 1 mV; the published runs differ by less than 0.1 mV.

## Limits

- The line model is one uniform, matched stripline with constant Dk and Df. It
  leaves out vias, connectors, packages, crosstalk, jitter and noise.
- The equalizer lessons assume ideal feedback timing, flat noise up to the
  symbol rate and no crosstalk. They compare tools; they do not sign off a link.
- The loss-budget shares come from vendor articles and a PCI-SIG presentation.
  The PCIe specification was not read. The repeater noise level is made up.
- Copper roughness uses the Hammerstad-Jensen factor, which cannot exceed 2.
- The power network is an illustrative lumped ladder. It belongs to no product.
- The part spreads in lesson 11-15 are assumptions. No published data was found
  on how 1% resistors are really distributed.
- The scores in lesson 11-16 are illustrative, except the loss score.

## Files

- `docs/examples/link-*.cir`: circuits, including the runs with the finer time step
- `docs/data/link-power/`: results, solver logs without local paths, and
  `manifest.json` with point counts and file hashes
- `assets/figures/link-power/`: charts that `tools/draw-result-charts.js` draws from those results
