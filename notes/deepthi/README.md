# Deepthi – Data collection & comparison

## Role
Collecting accelerometer data from the Bangle.js and comparing
original vs replayed signals.

## Done
### Original accelerometer logger – `accel_logger.js` (PR #1, 23 Nov 2026)
- Wrote the first data-logging app for the Bangle.js (Espruino JavaScript)
- Records 3-axis acceleration (in g) with timestamps to `accel.csv` on the watch
- Button starts/stops recording; data buffered and written to flash every 25 samples
- Saves remaining data if the app is closed mid-recording
- Runs at ~12.5 Hz (default sampling rate)
- Documented usage and output format in the PR

**Output format**
    Time,X,Y,Z
    1732374012.104,-0.042,0.118,-0.985

**Impact:** the team extended this logger to 100 Hz (I2C register setting),
keeping the same structure and CSV format. Early datasets (~12.4 Hz)
were recorded with this version.

## In progress
- Recording a 100 Hz reference dataset: rest, left-right slow/fast,
  forward-back, circles

## Next
- Compare original vs replayed recordings
  (`high_sample_rate_test1.csv` vs `high_sample_rate_result1.csv`):
  alignment, overlay plots, RMSE, correlation, frequency spectrum
