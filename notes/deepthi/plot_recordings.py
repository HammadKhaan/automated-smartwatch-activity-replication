"""
Plot the Bangle.js recordings in data/.

Usage (from notes/deepthi):
    python plot_recordings.py
Outputs:
    recordings_overview.png   all recordings stacked, same scale
    plots/<name>.png          one plot per recording
"""
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

DATA = Path("data")
RECORDINGS = [
    ("rest", "Rest - watch held still"),
    ("lr_fast", "Fast left-right"),
    ("fb_slow", "Forward-back"),
    ("circles", "Circles"),
    ("lr_slow", "Slow left-right"),
]
COLORS = {"X": "#2a7ab9", "Y": "#e07b39", "Z": "#4a9e5c"}

Path("plots").mkdir(exist_ok=True)

# one plot per recording
for name, title in RECORDINGS:
    d = pd.read_csv(DATA / f"{name}.csv").dropna()
    fig, ax = plt.subplots(figsize=(10, 3.6))
    for axis, c in COLORS.items():
        ax.plot(d.Time, d[axis], c, lw=1, label=axis)
    ax.set_title(f"{title}  ({name}.csv)", loc="left")
    ax.set_xlabel("time (s)")
    ax.set_ylabel("acceleration (g)")
    ax.set_ylim(-1.3, 1.0)
    ax.grid(alpha=0.3)
    ax.legend(ncol=3, loc="upper right")
    plt.tight_layout()
    plt.savefig(f"plots/{name}.png", dpi=110)
    plt.close()

# all recordings in one figure
fig, axs = plt.subplots(len(RECORDINGS), 1, figsize=(12, 11), sharey=True)
for ax, (name, title) in zip(axs, RECORDINGS):
    d = pd.read_csv(DATA / f"{name}.csv").dropna()
    for axis, c in COLORS.items():
        ax.plot(d.Time, d[axis], c, lw=0.9, label=axis)
    ax.set_title(f"{title}  ({name}.csv)", loc="left", fontsize=10)
    ax.set_ylabel("g")
    ax.set_xlim(0, 23)
    ax.grid(alpha=0.3)
axs[0].legend(ncol=3, loc="upper right", fontsize=8)
axs[-1].set_xlabel("time (s)")
fig.suptitle("Bangle.js recordings (~95 Hz)", fontsize=13)
plt.tight_layout()
plt.savefig("recordings_overview.png", dpi=110)
print("saved recordings_overview.png and plots/*.png")
