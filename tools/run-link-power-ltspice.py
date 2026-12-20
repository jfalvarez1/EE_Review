"""Reproduce the LTspice evidence for lessons 30-03 and 11-15.

Usage: python -X utf8 tools/run-link-power-ltspice.py --exe PATH_TO_LTSPICE
Writes circuits to docs/examples, data to docs/data/link-power and plots to
assets/figures/link-power. The power network is an illustrative lumped ladder,
not a model of any product. tools/test-link-power.js checks the results.
"""
import argparse
import csv
import hashlib
import importlib.util
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'docs/data/link-power'
FIGURES = ROOT / 'assets/figures/link-power'
SCRATCH = ROOT / '_audit/ltspice-link-power'

# The runner and the raw-file reader already exist for the capacitor studies.
spec = importlib.util.spec_from_file_location('pdn', ROOT / 'tools/run-pdn-ltspice.py')
pdn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdn)
for directory in (DATA, FIGURES, SCRATCH):
    directory.mkdir(parents=True, exist_ok=True)
pdn.DATA, pdn.SCRATCH = DATA, SCRATCH

# Same values as PDN_DEFAULT in assets/link-power-model.js; the test compares.
P = dict(rVrm=1e-3, lVrm=5e-9, nBulk=2, cBulk=220e-6, rBulk=6e-3, lBulk=2e-9, rPlane=.2e-3, lPlane=40e-12,
         nCer=12, cCer=10e-6, rCer=4e-3, lCer=.6e-9, rBall=.3e-3, lBall=20e-12, nPkg=0, cPkg=1e-6, rPkgCap=8e-3,
         lPkgCap=120e-12, rBump=.3e-3, lBump=8e-12, cDie=200e-9, rDie=4e-3)
VDD, STEP, TARGET = 0.8, 5.0, 0.8 * 0.03 / 5.0


def impedance(f, p):
    """Closed form, written separately from the browser model."""
    s = 2j * math.pi * f

    def shunt(z, n, c, r, l):
        return 1 / (1 / z + n / (r + s * l + 1 / (s * c))) if n else z
    z = shunt(p['rVrm'] + s * p['lVrm'], p['nBulk'], p['cBulk'], p['rBulk'], p['lBulk'])
    z = shunt(z + p['rPlane'] + s * p['lPlane'], p['nCer'], p['cCer'], p['rCer'], p['lCer'])
    z = shunt(z + p['rBall'] + s * p['lBall'], p['nPkg'], p['cPkg'], p['rPkgCap'], p['lPkgCap'])
    return shunt(z + p['rBump'] + s * p['lBump'], 1, p['cDie'], p['rDie'], 0)


def ladder(p, source):
    """n equal capacitors in parallel are drawn as one branch: n*C, R/n, L/n."""
    lines = [source, f"Rvrm reg a1 {p['rVrm']:.9g}", f"Lvrm a1 a {p['lVrm']:.9g} Rser=0"]

    def branch(name, node, n, c, r, l):
        if not n:
            return []
        return [f'R{name} {node} {name}1 {r/n:.9g}', f'L{name} {name}1 {name}2 {l/n:.9g} Rser=0', f'C{name} {name}2 0 {c*n:.9g} Rser=0']
    lines += branch('bulk', 'a', p['nBulk'], p['cBulk'], p['rBulk'], p['lBulk'])
    lines += [f"Rplane a b1 {p['rPlane']:.9g}", f"Lplane b1 b {p['lPlane']:.9g} Rser=0"]
    lines += branch('cer', 'b', p['nCer'], p['cCer'], p['rCer'], p['lCer'])
    lines += [f"Rball b c1 {p['rBall']:.9g}", f"Lball c1 c {p['lBall']:.9g} Rser=0"]
    lines += branch('pkg', 'c', p['nPkg'], p['cPkg'], p['rPkgCap'], p['lPkgCap'])
    lines += [f"Rbump c d1 {p['rBump']:.9g}", f"Lbump d1 die {p['lBump']:.9g} Rser=0",
              f"Rdie die d2 {p['rDie']:.9g}", f"Cdie d2 0 {p['cDie']:.9g} Rser=0"]
    return lines


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--exe', required=True)
    args = parser.parse_args()
    import numpy as np
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'font.size': 12, 'axes.facecolor': '#101d29', 'figure.facecolor': '#101d29', 'text.color': '#e3edf4',
                         'axes.labelcolor': '#e3edf4', 'xtick.color': '#c4d3df', 'ytick.color': '#c4d3df', 'axes.edgecolor': '#8b9eae',
                         'grid.color': '#425568', 'svg.fonttype': 'none', 'svg.hashsalt': 'ee-review-link-power',
                         'legend.facecolor': '#101d29', 'legend.edgecolor': '#425568'})
    manifest = {'simulator': 'LTspice', 'model': 'illustrative lumped ladder; not a product or a measured board',
                'parameters': P, 'target_ohm': TARGET, 'runs': {}}

    def save(fig, name):
        fig.tight_layout()
        path = FIGURES / (name + '.svg')
        fig.savefig(path, metadata={'Date': None})
        path.write_text('\n'.join(x.rstrip() for x in path.read_text(encoding='utf-8').splitlines()) + '\n', encoding='utf-8')
        fig.savefig(SCRATCH / (name + '.png'), dpi=110)
        plt.close(fig)

    # ---------- 1. Impedance seen from the die ----------
    networks = {'board-only': P, 'package-caps': {**P, 'nPkg': 8}}
    sweep = {}
    for name, p in networks.items():
        lines = ladder(p, 'VREG reg 0 0') + ['ILOAD 0 die AC 1', '.ac dec 200 1k 1g', '.save V(die)']
        variables, rows, record = pdn.run(args.exe, 'link-pdn-' + name, lines)
        k = variables.index('v(die)')
        out = [(r[0].real, r[k]) for r in rows]
        error = max(abs(z - impedance(f, p)) / abs(impedance(f, p)) for f, z in out)
        if error > 1e-5:
            raise AssertionError(f'LTspice and the closed form disagree for {name}: {error}')
        top = max((x for x in out if x[0] > 1e7), key=lambda x: abs(x[1]))
        record.update(max_relative_complex_error=error, peak_hz=top[0], peak_ohm=abs(top[1]))
        manifest['runs']['ac-' + name] = record
        pdn.csv_write('link-pdn-' + name, ['frequency_Hz', 'Zreal_ohm', 'Zimag_ohm', 'Zmag_ohm'], [(f, z.real, z.imag, abs(z)) for f, z in out])
        sweep[name] = np.array([(f, abs(z)) for f, z in out])
    fig, ax = plt.subplots(figsize=(10, 6))
    for name, label, color, style in [('board-only', 'Board capacitors only', '#ffce71', '-'), ('package-caps', 'Plus 8 × 1 µF in the package', '#6ee7ff', '--')]:
        ax.loglog(sweep[name][:, 0], sweep[name][:, 1] * 1e3, color=color, ls=style, lw=2.2, label=label)
        r = manifest['runs']['ac-' + name]
        ax.plot(r['peak_hz'], r['peak_ohm'] * 1e3, 'o', color=color, ms=6)
        ax.annotate(f"{r['peak_ohm']*1e3:.0f} mΩ at {r['peak_hz']/1e6:.0f} MHz", (r['peak_hz'], r['peak_ohm'] * 1e3),
                    xytext=(-12, 8) if name == 'board-only' else (0, 14), textcoords='offset points', ha='right' if name == 'board-only' else 'left', color=color)
    ax.axhline(TARGET * 1e3, color='#c4d3df', ls=':', lw=1.6, label=f'Target {TARGET*1e3:.1f} mΩ')
    ax.set(xlabel='Frequency (Hz)', ylabel='Impedance seen from the die (mΩ)', xlim=(1e3, 1e9), ylim=(.5, 200),
           title='LTspice AC sweep: the last peak belongs to the package and die')
    ax.grid(True, which='both', alpha=.3)
    ax.legend(loc='upper left', fontsize=10)
    save(fig, 'pdn-impedance')

    # ---------- 2. One step against a burst at the peak ----------
    # Each network is switched at its own peak, which is the worst rate for it.
    traces = {}
    for name in ('step', 'burst'):
        for net, p in networks.items():
            key, period = f'{name}-{net}', 1 / manifest['runs'][f'ac-{net}']['peak_hz']
            width, repeat = (1, 2) if name == 'step' else (period / 2 - 1e-9, period)
            load = f'PULSE(0 {STEP:g} 50n 1n 1n {width:.9g} {repeat:.9g})'
            for suffix, dt in (('', 100e-12), ('-fine', 50e-12)):
                lines = ladder(p, f'VREG reg 0 {VDD:g}') + [f'ILOAD die 0 {load}', f'.tran 0 600n 0 {dt:.9g}', '.save V(die) I(ILOAD)']
                variables, rows, record = pdn.run(args.exe, 'link-load-' + key + suffix, lines)
                a, b = variables.index('v(die)'), variables.index('i(iload)')
                trace = np.array([(r[0].real, r[a].real, r[b].real) for r in rows])
                if suffix:
                    gap = float(np.max(np.abs(traces[key][:, 1] - np.interp(traces[key][:, 0], trace[:, 0], trace[:, 1]))))
                    if gap > 1e-3:
                        raise AssertionError(f'Time step is too coarse for {key}: {gap}')
                    main_record.update(max_timestep_difference_V=gap, fine_run=record)
                else:
                    traces[key], main_record = trace, record
            main_record.update(droop_V=VDD - float(traces[key][:, 1].min()), highest_V=float(traces[key][:, 1].max()))
            manifest['runs'][key] = main_record
            pdn.csv_write('link-load-' + key, ['time_s', 'die_V', 'load_A'], traces[key])
    fig, axes = plt.subplots(2, 1, figsize=(10, 7), sharex=True, sharey=True)
    for ax, net, title in zip(axes, networks, ['Board capacitors only', 'Plus 8 × 1 µF in the package']):
        f0 = manifest['runs'][f'ac-{net}']['peak_hz']
        for name, label, color, style in [('burst', f'5 A switched at {f0/1e6:.0f} MHz', '#ffce71', '-'), ('step', 'One 5 A step', '#6ee7ff', '-')]:
            t, droop = traces[f'{name}-{net}'], manifest['runs'][f'{name}-{net}']['droop_V']
            ax.plot(t[:, 0] * 1e9, t[:, 1], color=color, ls=style, lw=1.7, label=f'{label}: droop {droop*1e3:.0f} mV')
        ax.axhline(VDD * .97, color='#c4d3df', ls=':', lw=1.4)
        ax.set(ylabel='Die voltage (V)', title=title, ylim=(.5, 1.25))
        ax.grid(True, alpha=.3)
        ax.legend(loc='upper right', fontsize=10, ncol=2)
    axes[1].set(xlabel='Time (ns)', xlim=(0, 600))
    save(fig, 'pdn-load')

    # ---------- 3. Monte Carlo on a feedback divider ----------
    runs = 1001
    lines = ['* mc(value, tolerance) draws evenly between the limits. One set of draws per run.',
             '.step param run 1 %d 1' % runs, 'Vref ref 0 {mc(0.6,0.01)}', 'Rtop out fb {mc(45.3k,0.01)}', 'Rbot fb 0 {mc(10k,0.01)}',
             '* A high-gain amplifier sets the output so that the divider tap equals the reference.',
             'Eamp out 0 ref fb 1e9', '.op', '.save V(out)']
    variables, rows, record = pdn.run(args.exe, 'link-tolerance-mc', lines)
    k = variables.index('v(out)')
    vout = np.array([r[k].real for r in rows])
    nominal, s = 0.6 * 5.53, 45.3 / 55.3
    worst = (0.594 * (1 + 45.3 * .99 / 10.1), 0.606 * (1 + 45.3 * 1.01 / 9.9))
    rss = 0.01 * math.sqrt(1 + 2 * s * s)
    if len(vout) != runs or vout.min() < worst[0] or vout.max() > worst[1]:
        raise AssertionError('Monte Carlo runs are missing or outside the corner limits')
    outside = float(np.mean(np.abs(vout / nominal - 1) > rss))
    record.update(runs=runs, mean_V=float(vout.mean()), sigma_V=float(vout.std(ddof=1)), min_V=float(vout.min()), max_V=float(vout.max()),
                  worst_V=worst, rss_fraction=rss, fraction_outside_rss=outside)
    manifest['runs']['tolerance-mc'] = record
    pdn.csv_write('link-tolerance-mc', ['run', 'vout_V'], list(enumerate(vout, 1)))
    fig, ax = plt.subplots(figsize=(10, 5.4))
    ax.hist(vout, bins=40, color='#34d399', edgecolor='#101d29')
    for x, label, color, style in [(worst[0], 'Worst case', '#fb7185', '-'), (worst[1], None, '#fb7185', '-'),
                                   (nominal * (1 - rss), 'RSS of the limits', '#ffce71', '--'), (nominal * (1 + rss), None, '#ffce71', '--')]:
        ax.axvline(x, color=color, ls=style, lw=2, label=label)
    ax.set(xlabel='Output voltage (V)', ylabel='Number of runs', title=f'LTspice: {runs:,} runs, every part spread evenly over ±1%')
    ax.legend(loc='upper center', bbox_to_anchor=(.5, -.16), fontsize=10, ncol=2)
    ax.grid(True, axis='y', alpha=.3)
    ax.set_axisbelow(True)
    save(fig, 'tolerance-mc')

    manifest['simulator_version'] = (DATA / 'link-pdn-board-only-log.txt').read_text(encoding='utf-8').splitlines()[0]
    (DATA / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    for name, r in manifest['runs'].items():
        print(name, {k: v for k, v in r.items() if 'sha' not in k and k != 'fine_run'})


if __name__ == '__main__':
    main()
