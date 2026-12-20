# /// script
# requires-python = ">=3.12"
# dependencies = ["sysloss==1.10.1", "monaco==0.24.0", "numpy", "scipy"]
# ///
"""Battery to regulator to 3.3 V rail: power budget (sysLoss) and tolerances (monaco).

Every part value is illustrative. Replace them with data-sheet numbers.
Run:  uv run rail-3v3-budget.py
"""
from itertools import product
from math import sqrt

import monaco as mc
import numpy as np
from scipy.stats import uniform
from sysloss.components import Converter, PLoad, Source
from sysloss.system import System

# name: (minimum, nominal, maximum)
PARTS = {
    "v_batt": (3.4, 3.8, 4.35),        # V, open-circuit battery voltage
    "r_batt": (0.04, 0.05, 0.08),      # ohm, battery and wiring
    "eff": (0.87, 0.90, 0.93),         # buck-boost efficiency at this load
    "p_load": (0.8, 1.0, 1.2),         # W, total load on the rail
    "v_ref": (0.594, 0.600, 0.606),    # V, 1% reference
    "r_top": (44847, 45300, 45753),    # ohm, 1% feedback resistor
    "r_bot": (9900, 10000, 10100),     # ohm, 1% feedback resistor
}
OUTPUTS = ("rail (V)", "battery current (A)", "total loss (W)")


def budget(v_batt, r_batt, eff, p_load, v_ref, r_top, r_bot):
    """Solve the power tree for one set of part values."""
    v_rail = v_ref * (1 + r_top / r_bot)
    tree = System("3V3 rail", Source("Battery", vo=v_batt, rs=r_batt))
    tree.add_comp("Battery", comp=Converter("Regulator", vo=v_rail, eff=eff))
    tree.add_comp("Regulator", comp=PLoad("Load", pwr=p_load))
    table = tree.solve().set_index("Component")
    return v_rail, float(table.loc["Battery", "Iout (A)"]), float(table.loc["System total", "Loss (W)"])


def by_hand(v_batt, r_batt, eff, p_load, **_):
    """Independent check: solve I * (V - I*R) = P / eff for the battery current."""
    p_in = p_load / eff
    amps = (v_batt - sqrt(v_batt**2 - 4 * r_batt * p_in)) / (2 * r_batt)
    return amps, amps**2 * r_batt + p_in - p_load


def monte_carlo(draws=1024, seed=1):
    """Spread every part evenly between its limits and collect the results."""
    sim = mc.Sim(name="rail", ndraws=draws, seed=seed, verbose=False, fcns={
        "preprocess": lambda case: tuple(case.invals[n].val for n in PARTS),
        "run": lambda *values: budget(*values),
        "postprocess": lambda case, *out: [case.addOutVal(n, v) for n, v in zip(OUTPUTS, out)],
    })
    for name, (low, _, high) in PARTS.items():
        sim.addInVar(name=name, dist=uniform, distkwargs={"loc": low, "scale": high - low})
    sim.runSim()
    return {n: np.asarray(sim.outvars[n].nums, dtype=float) for n in OUTPUTS}


def main():
    nominal = {n: v[1] for n, v in PARTS.items()}
    values = budget(**nominal)
    for got, want in zip(values[1:], by_hand(**nominal)):
        assert abs(got - want) < 1e-4, f"sysLoss gives {got}, by hand {want}"

    spread = monte_carlo()
    corners = np.array([budget(*c) for c in product(*((v[0], v[2]) for v in PARTS.values()))])
    print(f"{'':21}{'nominal':>9}{'1% to 99% of runs':>21}{'worst case':>21}")
    for i, name in enumerate(OUTPUTS):
        low, high = np.percentile(spread[name], [1, 99])
        worst = corners[:, i].min(), corners[:, i].max()
        assert worst[0] - 1e-6 <= spread[name].min() and spread[name].max() <= worst[1] + 1e-6, name
        print(f"{name:21}{values[i]:9.4f}{low:11.4f} to {high:.4f}{worst[0]:11.4f} to {worst[1]:.4f}")


if __name__ == "__main__":
    main()
