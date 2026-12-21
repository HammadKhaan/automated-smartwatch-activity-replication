import matplotlib.pyplot as plt
import numpy as np


def uniform_grid(t_start, t_end, fs):
    n = int(np.floor((t_end - t_start) * fs + 1e-9)) + 1
    return t_start + np.arange(n) / fs


def band_gain(f, f_lo, f_hi):
    """band pass with cosin on both ends"""
    h = np.ones_like(f)
    lo0 = f_lo / 2
    rise = (f > lo0) & (f < f_lo)
    h[f <= lo0] = 0.0
    h[rise] = 0.5 - 0.5 * np.cos(np.pi * (f[rise] - lo0) / (f_lo - lo0))
    hi1 = f_hi * 1.5
    fall = (f > f_hi) & (f < hi1)
    h[fall] = 0.5 + 0.5 * np.cos(np.pi * (f[fall] - f_hi) / (hi1 - f_hi))
    h[f >= hi1] = 0.0
    return h


def make_chunks(events, start, t0):
    chunks = []
    c_t = t0
    c_p = np.round(start, 3)
    for kind, t_end, p in events:
        dt = t_end - c_t
        if kind == "move":
            target = np.round(start + p, 3)
            delta = target - c_p
            dist = float(np.sqrt(np.sum(delta**2)))
            chunks.append(["move", delta, dist / dt, dt, target, t_end])
            c_p = target
        else:
            chunks.append(["dwell", None, None, dt, None, t_end])
        c_t = t_end
    return chunks


def find_junction_load(chunks, jerk):
    # cheking velocity diffs (jerk) on the determined motions and returning the worst seen value
    worst = 0.0
    prev = None
    for i in chunks:
        if i[0] != "move":
            prev = None
            continue
        vel = i[1] / i[3]
        if prev is not None:
            worst = max(worst, np.sqrt(np.sum((vel - prev) ** 2)) / jerk)
        prev = vel
    return worst


def fmt(v):
    return f"{v:.3f}"


def plot_xy(x, y, title="XY path", show_points=False, save_as=None):
    """Plot y against x on a 2D plane with equal axis scaling."""
    x = np.asarray(x)
    y = np.asarray(y)

    fig, ax = plt.subplots(figsize=(6, 6))
    ax.plot(x, y, "-", linewidth=1)
    if show_points:
        ax.plot(x, y, ".", markersize=3)

    ax.plot(x[0], y[0], "go", label="start")  # green = start
    ax.plot(x[-1], y[-1], "ro", label="end")  # red = end

    ax.set_xlabel("X (mm)")
    ax.set_ylabel("Y (mm)")
    ax.set_title(title)
    # 1 mm in X looks like 1 mm in Y
    ax.set_aspect("equal", adjustable="datalim")
    ax.grid(True, alpha=0.3)
    ax.legend()

    if save_as:
        fig.savefig(save_as, dpi=150, bbox_inches="tight")
    plt.show()
