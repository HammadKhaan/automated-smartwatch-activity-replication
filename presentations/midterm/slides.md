---
theme: default
title: Automated Smartwatch Activity Replication
info: Lab Ubiquitous Systems — mid-term progress
class: text-center
transition: slide-left
routerMode: hash
---

# Automated Smartwatch Activity Replication

Mid-term progress · Lab Ubiquitous Systems

<div class="pt-10 opacity-80">
Ahsal · Deepthi · Hammad · Mubashir
</div>

<div class="abs-b pb-8 text-sm opacity-60">
Making wearable experiments repeatable with a 3D printer as a motion machine
</div>

---

# Goal and setup

Reproduce a recorded smartwatch movement **physically**, so the same activity can be replayed and measured again and again.

```mermaid {scale: 0.7}
flowchart LR
  A["Watch records<br/>acceleration"] -->|CSV| B["Convert to<br/>G-code"]
  B -->|USB| C["Printer head<br/>replays motion"]
  C --> D["Watch on head<br/>records again"]
  D --> E["Compare<br/>with original"]
```

<div class="grid grid-cols-3 gap-6 pt-6 text-sm">
<div><b>Watch</b><br/>Bangle.js, Espruino JavaScript, Bluetooth LE (Nordic UART)</div>
<div><b>Actuator</b><br/>Ultimaker 2+, Marlin-based G-code, 223 × 223 mm bed</div>
<div><b>Glue</b><br/>Browser (Web Bluetooth + Web Serial) and Python scripts</div>
</div>

---

# What we have built

<div class="grid grid-cols-3 gap-8 pt-2 text-sm">

<div>

### 1 · Record

`accel_logger.js` on the watch

- Logs raw X, Y, Z (in g) at 12.5 Hz
- Saves `accel.csv` on the watch
- One button to start/stop

</div>

<div>

### 2 · Replay

`replay/accel_to_gcode.py`

- Band-pass 0.4–10 Hz removes gravity and drift
- Integrates twice → position path
- Scales to printer speed, acceleration and travel limits
- One timed `G1` move per sample: the head keeps the recording's timing
- Simulates the printer's planner to check timing

</div>

<div>

### 3 · Live + check

**Motion Plotter** web app

- Streams watch tilt to the printer live
- Bed preview, emergency stop, G-code export

`replay/compare.py`

- Aligns original and replayed recordings
- Correlation and amplitude ratio per axis

</div>

</div>

---

# Challenges so far

<div class="grid grid-cols-2 gap-8 pt-2">

<div>

### Signal → motion

- G-code describes **positions**, the watch measures **acceleration** — we have to integrate twice
- Naive integration drifts within seconds → frequency-domain band-pass instead
- Printer limits shrink the motion: speed, acceleration, jerk
- Marlin silently drops moves of ≤ 5 steps (~0.06 mm)

</div>

<div>

### Hardware

- Our Bangle.js 1's accelerometer stopped responding (the sensor chip gives no answer at all)
- Workaround for the live demo: a compass-driven sender

</div>

</div>

---

# Next steps

<v-clicks>

- **Get a working accelerometer** — replacement watch
- **First full loop:** record an activity → replay on the printer with the watch mounted → run `compare.py`
- **Measure repeatability:** replay the same recording several times and compare the runs
- **Goal 2:** simulate activities and add configurable noise to the generated data
- **Document** the data format, printer limits and setup for the final report

</v-clicks>

<div class="abs-b pb-8 text-center opacity-60">
Questions?
</div>
