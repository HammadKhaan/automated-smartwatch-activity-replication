# Deepthi – Data collection & comparison

## Role
- Recording real wrist movements with the Bangle.js (data collection)
- Tools for comparing original vs. printer-replayed recordings (evaluation)
- Tool for adding user-defined noise to recordings (Goal B)

## Earlier contribution
- PR #1: first `accel_logger.js` (12.5 Hz, saves X/Y/Z to watch storage).
  It was later extended to the 100 Hz version now in the repo.

## Dataset (`data/`)
Recorded with the 100 Hz logger (effective rate ~95 Hz because of small gaps).
Watch worn on the wrist, arm resting flat on a table.

| File | Movement | Duration | Main axis / frequency |
|---|---|---|---|
| `rest.csv` | watch held still | 21.5 s | noise ~0.01 g (baseline) |
| `lr_fast.csv` | fast left-right | 7.7 s | Y, ~1.2 Hz, up to ~0.8 g |
| `fb_slow.csv` | forward-back | 14.5 s | Y, ~1.3 Hz |
| `circles.csv` | circles | 12.9 s | X + Y together, ~0.7 Hz |
| `lr_slow.csv` | slow left-right | 22.8 s | Y, very small (~0.1 g) |

(lr = left-right, fb = forward-back)

Plot of all recordings: `recordings_overview.png`

## Findings
- Slow movements give very small acceleration signals (~0.1 g), close to the noise
  level. The printer will need faster/larger movements to reproduce something measurable.
- The wrist must stay flat. Lifting or tilting the wrist changes how gravity shows up
  on the axes and hides the actual movement.
- The first and last ~1 s of every file contain button-press spikes. Trim them before use.
- Forward-back mostly shows on Y, not X as expected. The watch orientation on the
  wrist needs to be checked.

## Problem found: accelerometer lock-up
After several recordings the sensor started returning only zeros
(`Bangle.accelRd(0x0F)` returned 255 instead of 21). Probable cause: the logger opens
its own I2C connection on the accelerometer pins while the firmware also reads the
sensor, so the two collide. A soft reset did not fix it.
Suggested fix: use `Bangle.accelRd()` / `Bangle.accelWr()` instead of a separate
I2C object.

## Tools
- `compare.ipynb`: compares an original recording with the printer replay.
  It resamples both to 100 Hz, band-pass filters (0.3–10 Hz), aligns them in time
  with cross-correlation, then reports per-axis correlation, RMSE, amplitude ratio
  and dominant frequency, with overlay and spectrum plots.
  **Status:** finished and tested on synthetic data; not yet run on real replay
  data (waiting for a printer replay recording).
- `add_noise.py`: creates noisy variants of a recording (random noise, drift,
  amplitude scale, speed change, timing jitter). Gravity is kept, only the
  motion is changed.
  Example: `python add_noise.py data/lr_fast.csv --n 5 --noise 0.01`
  **Status:** done and tested on real data (see below).

## Noise simulation result
Ran `add_noise.py` on `lr_fast.csv` and made 5 variants (noise 0.01 g, up to ±15 %
amplitude, up to ±10 % speed). Preview: `noisy_preview.png`
- The movement shape and gravity are kept.
- Timing and size vary like a real person repeating the same movement.
- These variants can be used to test the printer with more realistic input.
- The noisy CSV files are not uploaded; they can be recreated with the command above.

## Next steps
- Record the same movement on the watch while the printer replays it, then run
  `compare.ipynb` on original vs. replay.
- Build a simulator that generates movements from scratch (activity type, speed,
  amplitude, duration plus human-like variation).
- Re-record forward-back once the sensor works again.
