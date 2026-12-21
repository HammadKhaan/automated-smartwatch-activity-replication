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

# Goal and Setup

**Replay recorded sensor data:** use a 3D printer's actuators, controlled through G-code, to reproduce the original smartwatch accelerometer readings as closely as possible.

## Equipment & Tools

<div class="grid grid-cols-2 gap-4 mt-4">
  <div class="border rounded-lg p-4">
    <b>⌚ Smartwatch</b>
    <div class="text-sm mt-1">Bangle.js for accelerometer data collection</div>
  </div>
  <div class="border rounded-lg p-4">
    <b>🖨️ 3D Printer</b>
    <div class="text-sm mt-1">Ultimaker 2+ to physically reproduce the recorded movements</div>
  </div>
  <div class="border rounded-lg p-4">
    <b>💻 Computing</b>
    <div class="text-sm mt-1">Python for signal processing, motion reconstruction and G-code generation</div>
  </div>
  <div class="border rounded-lg p-4">
    <b>🔌 Printer Interface</b>
    <div class="text-sm mt-1">Pronterface currently sends the G-code over USB. Browser-based Web Serial integration is not finished yet.</div>
  </div>
</div>

---
theme: default
background: white
---

# From Watch Motion to 3D Printer

<div class="grid items-center justify-items-center text-center mt-6 gap-y-2" style="grid-template-columns: 1fr 32px 1fr 32px 1fr 32px 1fr;">
  <!-- Top row -->
  <div>
    <img src="/watch_on_hand.jpg" class="h-28 mx-auto object-contain" />
    <b class="text-sm">1. Collect Data</b>
    <div class="text-xs">Record motion with a smartwatch</div>
  </div>
  <div class="text-2xl">→</div>
  <div>
    <img src="/acc_d.png" class="h-28 mx-auto object-contain" />
    <b class="text-sm">2. Sensor Signal</b>
    <div class="text-xs">Raw X, Y readings</div>
  </div>
  <div class="text-2xl">→</div>
  <div>
    <div class="h-28 flex items-center justify-center text-5xl">⚙️</div>
    <b class="text-sm">3. Process Data</b>
    <div class="text-xs">Filter, integrate and reconstruct</div>
  </div>
  <div class="text-2xl">→</div>
  <div>
    <div class="h-28 flex items-center justify-center">
      <div class="font-mono text-xs text-left bg-gray-100 rounded p-2">
        G1 X10 Y12 F1800<br>G1 X14 Y18 F2100<br>G1 X21 Y19 F1500
      </div>
    </div>
    <b class="text-sm">4. Generate G-code</b>
    <div class="text-xs">Convert into timed movements</div>
  </div>
  <!-- Down arrow under G-code -->
  <div class="text-2xl" style="grid-column: 7;">↓</div>
  <!-- Bottom row -->
  <div style="grid-column: 5; grid-row: 3;">
    <img src="/acc_d.png" class="h-28 mx-auto object-contain" />
    <b class="text-sm">6. Replayed data</b>
    <div class="text-xs"></div>
  </div>
  <div class="text-2xl" style="grid-column: 6; grid-row: 3;">←</div>
  <div style="grid-column: 7; grid-row: 3;">
    <img src="/watch_on_printer.jpeg" class="h-28 mx-auto object-contain" />
    <b class="text-sm">5. 3D Printer</b>
    <div class="text-xs">Replays the reconstructed motion</div>
  </div>
 <!-- Evaluate: arrows from 2 (down) and 6 (left) -->
  <div class="text-2xl" style="grid-column: 3; grid-row: 2;">↓</div>
  <div class="text-2xl" style="grid-column: 4; grid-row: 3;">←</div>
  <div style="grid-column: 3; grid-row: 3;">
    <div class="h-28 flex items-center justify-center text-5xl">📊</div>
    <b class="text-sm">Evaluate</b>
    <div class="text-xs">Compare original and replayed data</div>
  </div>
</div>

---

# Team Contributions
<div class="mt-10 space-y-6">

| Name     | Contribution                                |
| -------- | ------------------------------------------- |
| Ahsal    | G-code generation and printer and printer interactions              |
| Hammad   | code generation and printer control frontend development      |
| Deepthi  | Watch data collection ( recordings at ~95 Hz), Goal 2 noise tool, evaluation tools|
| Mubashir | |
</div>


---

# What we have built

<div class="grid grid-cols-3 gap-8 pt-2 text-sm">

<div>

### 1 · Record

`accel_logger.js` on the watch

- Logs raw X, Y, Z (in g) at max 100Hz
- Saves `accel.csv` on the watch
- One button to start/stop

</div>

<div>

### 2 · Replay

`printer/main.py`

- Band-pass 0.4–10 Hz removes gravity and drift
- Integrates twice → position path in the In frequency domain.
- One timed `G1` move per sample: the head keeps the recording's timing
- Simulates the printer's planner to check timing

</div>

<div>

### 3 · Live + check

**Motion Plotter** web app

- Streams watch tilt to the printer live
- Bed preview, emergency stop, G-code export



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
<!-- - Marlin silently drops moves of ≤ 5 steps (~0.06 mm) -->

</div>

<div>

### Recorded data

- Slow movements give only ~0.1 g, close to the sensor noise
- Tilting the wrist moves gravity between the axes and hides the motion
- Start/stop button adds spikes: trim 1 s at each end

<!-- ### Hardware -->
<!---->
<!-- - Our Bangle.js 1's accelerometer stopped responding (the sensor chip gives no answer at all) -->
<!-- - Workaround for the live demo: a compass-driven sender -->

</div>

</div>


---

# Goal 2 · Simulating human variation

<div class="grid grid-cols-2 gap-8 pt-2 items-center">

<div class="text-sm">

`add_noise.py`

- Takes a real recording and creates variants with user-set **noise, drift, size, speed and timing jitter**
- Gravity is kept, only the motion changes
- Example: 5 variants of fast left-right, with 0.01 g noise, ±15 % size and ±10 % speed
- Same shape, human-like differences: usable as realistic test input for the printer

</div>

<div>
  <img src="/noisy_preview.png" class="mx-auto object-contain" style="max-height: 20rem" />
  <div class="text-xs text-center opacity-70">Black: original · colours: 5 noisy variants</div>
</div>

</div>

---

# Compute Pipeline

<div class="text-center text-sm mt-2">
CSV (X, Y) → Resample to 100 Hz → Detrend + taper → FFT → Filter + integrate twice → Inverse FFT
</div>

<div class="grid items-center text-center mt-8" style="grid-template-columns: 1fr 24px 1fr 24px 1fr;">
  <div>
    <img src="/filter.png" class="h-44 mx-auto object-contain" />
    <b class="text-sm">1. Band-pass Filter</b>
    <div class="text-xs">Keeps 0.2–10 Hz</div>
  </div>
  <div class="text-2xl">→</div>
  <div>
    <img src="/spectrum.png" class="h-44 mx-auto object-contain" />
    <b class="text-sm">2. Spectrum</b>
    <div class="text-xs">X axis before and after filtering</div>
  </div>
  <div class="text-2xl">→</div>
  <div>
    <img src="/path1.png" class="h-44 mx-auto object-contain" />
    <b class="text-sm">3. Integrated Path</b>
    <div class="text-xs">Reconstructed X–Y position</div>
  </div>
</div>

$$
P(\omega) = \frac{H(\omega)\,A(\omega)}{(j\omega)^2}
$$
---

# Next steps

<v-clicks>

- **Measure repeatability:** replay the same recording several times and compare the runs
- **Goal 2:** noise tool already works on real recordings (`add_noise.py`); next: simulate activities from scratch
- **First full loop:** replay a recording with the watch mounted and compare it with the original (`compare.ipynb`)
- **Document** the data format, printer limits and setup for the final report
  <!-- - **First full loop:** record an activity → replay on the printer with the watch mounted → run `compare.py` -->

</v-clicks>

<div class="abs-b pb-8 text-center opacity-60">
Questions?
</div>
