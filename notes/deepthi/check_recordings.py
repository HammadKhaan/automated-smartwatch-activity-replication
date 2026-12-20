"""
Quality check + summary numbers for every recording in data/.
These are the numbers used in the README dataset table.

Usage (from notes/deepthi):
    python check_recordings.py            # all CSVs in data/
    python check_recordings.py data/x.csv # one or more specific files
Output:
    printed table + recordings_summary.csv
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

files = [Path(f) for f in sys.argv[1:]] or sorted(Path("data").glob("*.csv"))
TRIM = 1.0  # s, ignore first/last second (button-press spikes)

rows = []
for f in files:
    d = pd.read_csv(f).dropna()
    t = d.Time.values
    dt = np.diff(t)
    duration = t[-1] - t[0]
    fs = (len(d) - 1) / duration

    # problems
    zeros = (d[["X", "Y", "Z"]].abs() < 0.001).all(axis=1).mean()
    big_gaps = int((dt > 2 * np.median(dt)).sum())

    # trimmed part for movement statistics
    core = d[(d.Time > t[0] + TRIM) & (d.Time < t[-1] - TRIM)]
    if len(core) < 20:
        core = d
    std = core[["X", "Y", "Z"]].std()
    main_axis = std.idxmax()
    mag = np.sqrt((core[["X", "Y", "Z"]] ** 2).sum(axis=1))

    # dominant frequency of the main axis (ignore < 0.3 Hz drift)
    tu = np.arange(core.Time.iloc[0], core.Time.iloc[-1], 1 / fs)
    x = np.interp(tu, core.Time, core[main_axis])
    x = x - x.mean()
    spec = np.abs(np.fft.rfft(x))
    freqs = np.fft.rfftfreq(len(x), 1 / fs)
    spec[freqs < 0.3] = 0
    dom_f = freqs[spec.argmax()]

    rows.append({
        "file": f.name,
        "samples": len(d),
        "duration_s": round(duration, 1),
        "rate_Hz": round(fs, 1),
        "gaps_over_2x": big_gaps,
        "max_gap_ms": round(dt.max() * 1000),
        "zeros_%": round(zeros * 100),
        "mean_|a|_g": round(mag.mean(), 2),
        "main_axis": main_axis,
        "main_axis_std_g": round(std[main_axis], 3),
        "main_axis_peak_g": round((core[main_axis] - core[main_axis].mean()).abs().max(), 2),
        "dominant_Hz": round(dom_f, 2),
        "status": "BROKEN (all zeros)" if zeros > 0.9 else "ok",
    })

summary = pd.DataFrame(rows)
pd.set_option("display.width", 200)
print(summary.to_string(index=False))
summary.to_csv("recordings_summary.csv", index=False)
print("\nsaved recordings_summary.csv")
print("notes: mean |a| should be ~1.0 g (gravity); main_axis_std near 0.01 g means no movement;"
      " dominant_Hz is only meaningful when there is movement.")
