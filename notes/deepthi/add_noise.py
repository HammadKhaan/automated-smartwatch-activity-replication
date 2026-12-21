"""
add_noise.py  -  make realistic variations of one Bangle.js recording (Goal B).

Takes a logger CSV (Time,X,Y,Z in g) and creates N new versions with
user-defined noise:
  --noise     random sensor noise, in g            (e.g. 0.02)
  --drift     slow wandering offset, in g          (e.g. 0.05)
  --scale     random strength change, +/- fraction (e.g. 0.15 = 85..115 %)
  --speed     random speed change, +/- fraction    (e.g. 0.10 = 90..110 %)
  --jitter    random timing wobble, in seconds     (e.g. 0.02)

Example:
  python add_noise.py data/lr_slow.csv --n 5 --noise 0.02 --scale 0.15 --speed 0.1
Output:
  data/noisy/lr_slow_noisy_1.csv ... _5.csv   (same Time,X,Y,Z format)
  noisy_preview.png                            (original vs variations)
"""

import argparse
import os

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

AXES = ["X", "Y", "Z"]


def make_variation(df, rng, noise, drift, scale, speed, jitter):
    t = df["Time"].to_numpy() - df["Time"].iloc[0]
    out = {}

    # 1. speed change: the whole movement happens a bit faster or slower
    s = 1 + rng.uniform(-speed, speed)
    t_new = t / s

    # 2. timing jitter: smooth random wobble of the time axis (keeps it increasing)
    if jitter > 0:
        wobble = np.cumsum(rng.normal(0, 1, len(t)))
        wobble = (wobble - wobble.mean()) / (np.abs(wobble).max() + 1e-12) * jitter
        t_new = np.maximum.accumulate(t_new + wobble)

    # resample back to the original time grid so every file has the same timestamps
    for a in AXES:
        g = df[a].to_numpy()
        mean = g.mean()                                  # keep gravity, change only the motion
        motion = np.interp(t, t_new, g - mean)

        # 3. strength change per axis
        motion *= 1 + rng.uniform(-scale, scale)

        # 4. slow drift (random walk, smoothed)
        d = np.cumsum(rng.normal(0, 1, len(t)))
        d = d / (np.abs(d).max() + 1e-12) * drift

        # 5. white sensor noise
        n = rng.normal(0, noise, len(t))

        out[a] = mean + motion + d + n

    return pd.DataFrame({"Time": np.round(t, 5), **{a: np.round(out[a], 5) for a in AXES}})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("csv")
    p.add_argument("--n", type=int, default=5)
    p.add_argument("--noise", type=float, default=0.02)
    p.add_argument("--drift", type=float, default=0.0)
    p.add_argument("--scale", type=float, default=0.15)
    p.add_argument("--speed", type=float, default=0.10)
    p.add_argument("--jitter", type=float, default=0.0)
    p.add_argument("--seed", type=int, default=0, help="same seed = same output (reproducible)")
    p.add_argument("--out", default=os.path.join("data", "noisy"))
    args = p.parse_args()

    df = pd.read_csv(args.csv)
    df.columns = [c.strip() for c in df.columns]
    df = df[["Time"] + AXES].dropna().drop_duplicates("Time").reset_index(drop=True)

    os.makedirs(args.out, exist_ok=True)
    rng = np.random.default_rng(args.seed)
    base = os.path.splitext(os.path.basename(args.csv))[0]

    variations = []
    for i in range(1, args.n + 1):
        v = make_variation(df, rng, args.noise, args.drift, args.scale, args.speed, args.jitter)
        path = os.path.join(args.out, f"{base}_noisy_{i}.csv")
        v.to_csv(path, index=False)
        variations.append(v)
        print("saved", path)

    fig, axs = plt.subplots(3, 1, figsize=(12, 7), sharex=True)
    t0 = df["Time"] - df["Time"].iloc[0]
    for ax, a in zip(axs, AXES):
        for v in variations:
            ax.plot(v["Time"], v[a], lw=0.8, alpha=0.5)
        ax.plot(t0, df[a], color="black", lw=1.2, label="original")
        ax.set_ylabel(f"{a} (g)"); ax.grid(alpha=0.3)
    axs[0].legend(loc="upper right")
    axs[0].set_title(f"{base}: original (black) and {args.n} noisy variations")
    axs[-1].set_xlabel("time (s)")
    fig.tight_layout(); fig.savefig("noisy_preview.png", dpi=120)
    print("saved noisy_preview.png")


if __name__ == "__main__":
    main()
