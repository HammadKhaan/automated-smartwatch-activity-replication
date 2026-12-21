import pandas as pd
import numpy as np
import sys
from utils import uniform_grid, band_gain, make_chunks, find_junction_load, fmt, plot_xy

G_MM_S2 = 9806.65  # 1 g in mm/s²
F_LOW = 0.2  # low bandpass freq cutoff
F_HIGH = 10.0  # high bandpass freq cutoff
MIN_MOVE = 10 / 100  # mm minimum recognized move
MAX_HOLD = 100 / 1000  # maximum statiaonary time before generating dwell (G4)
CENTER = 113  # Center Coordinate
MAX_FEED = 300.0  # Max X/Y feedrate
ACCEL = 9000.0  # Max acceleration
LEAD_IN = 3.0  # delay before replay start
ANNOTATE = 1  # flag for timestamp in gcode
FS = 100  # Sampling frequency of data
JERK_MARGIN = 0.9  # Maximum allowed jerk load for calculation
JERK = 20  # Printer jerk limit
SCALE = 1  # factor for scaling everything
PLAN_FS = 50  # Motion planning sampling frequency
MIN_SEGMENT = 1.0 / PLAN_FS  # minimum time intervel bewteen motion samples


def frequency_domain_compute(acc, time, uniform_time, fs, order=0):
    """
    order
    0 just band pass
    -1 integrate once
    -2 integrate twise
    +1 derive
    """
    # interpolating value to match uniform time
    x = np.interp(grid, time, acc * G_MM_S2)
    n = len(x)

    edge = max(2, min(n // 10, int(0.2 * fs)))
    # making the values parallel to x axis
    begin_samples, end_samples = x[:edge].mean(), x[-edge:].mean()
    y = x - np.linspace(begin_samples, end_samples, n)

    ramp = 0.5 - 0.5 * np.cos(np.pi * np.arange(edge) / edge)

    # smooth filter for the edges to make end parts of the data smooth
    taper = np.ones(n)
    taper[:edge] = ramp
    taper[-edge:] = ramp[::-1]

    # power of 2 number that is almost doulbe of our samples size for padding
    nfft = 1 << int(np.ceil(np.log2(2 * n + 1)))

    y = y * taper  # applying taper on the values

    spectrum = np.fft.rfft(y, nfft)
    # list of frequencies for the spectrum
    freqs = np.fft.rfftfreq(nfft, 1 / fs)

    # creating a frequency response bandpass function
    H = band_gain(freqs, F_LOW, F_HIGH).astype(complex)

    w = 2 * np.pi * freqs  # omega = 2*pi*f
    w[0] = 1.0
    if order:
        H *= (1j * w) ** order  # applying our operation to the H
    spectrum = spectrum * H  # applying H on spectrum
    # inverse foruiert transforming the spectrum
    return np.fft.irfft(spectrum, nfft)[:n]


def plan_events(t, p):
    events = []
    c_t, c_p = t[0], p[0]
    for k in range(1, len(t)):
        dt = t[k] - c_t

        if dt < 0.9 * MIN_SEGMENT:  # remove timesample issues
            continue

        if np.max(np.abs(p[k] - c_p)) >= MIN_MOVE:  # add this point to events
            events.append(("move", t[k], p[k].copy()))
            c_t, c_p = t[k], p[k]

        elif dt >= MAX_HOLD:  # if not moving add "dwell" to the events
            # print(f"{np.abs(p[k] - c_p) }>= {MIN_MOVE}")

            events.append(("dwell", t[k], c_p.copy()))
            c_t = t[k]

    if t[-1] > c_t + 1e-9:  # matching the timing for the last part
        events.append(("dwell", t[-1], c_p.copy()))
    return events


args = sys.argv[1:]
fs = FS
df = pd.read_csv(args[0])

t = np.array(df["Time"])

print("median fs:", 1 / np.median(np.diff(t)), file=sys.stderr)
grid = uniform_grid(df["Time"][0], df.Time.iat[-1], 100)

pos, vel, accel = {}, {}, {}
pos["x"] = frequency_domain_compute(df["X"], df["Time"], grid, fs, -2)
pos["x"] -= pos["x"][0]
pos["y"] = frequency_domain_compute(df["Y"], df["Time"], grid, fs, -2)
pos["y"] -= pos["y"][0]

# ploting the motion
plot_xy(pos["x"], pos["y"])


vel["x"] = frequency_domain_compute(df["X"], df["Time"], grid, fs, -1)
vel["y"] = frequency_domain_compute(df["Y"], df["Time"], grid, fs, -1)

accel["x"] = frequency_domain_compute(df["X"], df["Time"], grid, fs, 0)
accel["y"] = frequency_domain_compute(df["Y"], df["Time"], grid, fs, 0)

wp_t = uniform_grid(t[0], t[-1], PLAN_FS)
start = np.array([CENTER, CENTER])
events = []
chunks = []

scale = SCALE
for _ in range(10):
    events = plan_events(wp_t, np.column_stack([pos["x"], pos["y"]]) * scale)
    chunks = make_chunks(events, start, t[0])
    load = find_junction_load(chunks, JERK)
    if load > JERK_MARGIN:
        print(
            "load : ",
            load,
            "must be less that ",
            JERK_MARGIN,
            "changing scale and recalculating.",
        )

        scale = 0.98 * JERK_MARGIN / load
    else:
        break


# generating Gcode

g = [
    "; ==========================================",
    "; Accelerometer replay for Ultimaker 2+",
    "; ==========================================",
    "G21 ; millimetres",
    "G90 ; absolute positioning",
    "M220 S100 ; speed factor 100% (a changed factor would break the timing)",
    f"M203 X{MAX_FEED:.0f} Y{MAX_FEED:.0f} ; max feedrate mm/s",
    f"M201 X{ACCEL:.0f} Y{ACCEL:.0f} ; max acceleration mm/s2",
    f"M204 S{ACCEL:.0f} ; acceleration for normal moves (T is filament-only on UM2)",
    f"M205 X{JERK:.1f} B{int(MIN_SEGMENT * 500)} ; XY jerk mm/s, min segment time us",
]

g.append("G28 X0 Y0 ; ")

start_words = f"X{fmt(start[0])} Y{fmt(start[1])}"
g += [
    f"G1 {start_words} F6000 ; go to start",
    "M400",
    f"G4 P{int(round(LEAD_IN * 1000))} ;wait 3 seconds ",
    f"; --- replay starts at CSV Time {
        t[0]:.5f} s; t= is the CSV Time each move ends ---",
]


owed_ms = 0.0  # rounding carry so dwells do not drift
for kind, _delta, feed, dt, target, t_end in chunks:
    note = f" ; t={t_end:.5f}" if ANNOTATE else ""  # CSV clock
    if kind == "move":
        words = f"X{fmt(target[0])} Y{fmt(target[1])}"
        g.append(f"G1 {words} F{feed * 60:.2f}{note}")
    else:
        owed_ms += dt * 1000
        ms = int(round(owed_ms))
        if ms > 0:
            g.append(f"G4 P{ms}{note}")
            owed_ms -= ms
g += ["M400 ; wait for the replay to finish", "; --- end ---"]
# print("\n".join(g) + "\n")


with open("output.gcode", "w") as f:
    f.write("\n".join(g) + "\n")
print("wrote gcode to output.gcode")
