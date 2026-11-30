
# Project Progress Notes — Smartwatch Motion Experiments and Motion Plotter Development

## Summary

Conducted experiments with the Bangle.js smartwatch to investigate accelerometer-based hand motion tracking and its potential application in controlling an Ultimaker 2+ 3D printer. Explored sensor data collection, motion interpretation, and the challenges associated with translating hand movements into accurate 2D coordinates.

Alongside Hammad Khan, contributed to the development of a functional web-based Motion Plotter application. The application provides options to connect a smartwatch and 3D printer, visualize and record drawing paths, use mouse or touchscreen input as an alternative to smartwatch control, and generate and export standalone G-code files.

## Experiments and Research

- **Accelerometer Data Collection** — Experimented with collecting motion data from the Bangle.js using `Bangle.on("accel")`, `Bangle.getAccel()`, and `Bangle.accelRd()`.

- **Motion Data Analysis** — Investigated how hand movements, tilting, and changes in smartwatch orientation affect accelerometer readings.

- **Rotation Compensation** — Identified the limitations of treating accelerometer readings as direct positional acceleration because hand rotations and tilting influence the measurements. Explored the possibility of using gravity measurements to compensate for orientation changes.

- **Magnetometer Experiments** — Investigated the use of magnetometer data as an additional source of orientation information. Experimented with magnetometer configuration and sampling rates, achieving approximately 1500 Hz.

- **Sampling Rate Investigation** — Examined the accelerometer's fixed sampling rate of 12.5 Hz and explored alternative sensor configurations for improving motion tracking.

- **Motion-to-Coordinate Translation** — Explored approaches for converting accelerometer readings into velocity, position, and drawing coordinates for the printer bed.

- **G-code and Printer Communication** — Investigated G-code commands required for controlling printer movements, managing coordinates, and communicating with the Ultimaker 2+.

## Frontend Development

Collaborated with Hammad Khan to develop the web-based Motion Plotter application, integrating smartwatch connectivity, printer communication, drawing visualization, and G-code generation.

### What Was Implemented

- **Smartwatch Connectivity (`watch.js`)** — Connects the Bangle.js smartwatch through Web Bluetooth and receives motion data over Bluetooth UART.

- **Printer Connectivity (`printer.js`)** — Implements Web Serial communication with the Ultimaker 2+ at 250,000 baud, including G-code transmission, acknowledgements, temperature monitoring, and printer controls.

- **Interactive Printer Bed (`bed-view.js`)** — Visualizes a 223 × 223 mm printer bed with a grid, recorded drawing paths, and a live cursor.

- **Mouse and Touch Input (`app.js`)** — Allows users to draw directly on the virtual printer bed using a mouse or touchscreen as an alternative to smartwatch input.

- **Motion Recording and Editing** — Supports recording, pausing, undoing, and clearing drawing paths.

- **G-code Generation (`gcode.js`)** — Implements coordinate transformations, path simplification using the Douglas–Peucker algorithm, extrusion calculations, and G-code generation.

- **G-code Export** — Allows users to export recorded drawing paths as standalone `.gcode` files for subsequent 3D printing.

- **User Interface (`index.html`, `styles.css`)** — Provides a responsive interface with device connection options, motion telemetry, printer status, settings, activity logs, and light/dark themes.

## Intended Workflow

1. Upload the motion-sender program to the Bangle.js smartwatch.
2. Open the web application in Google Chrome or Microsoft Edge.
3. Connect the smartwatch through Bluetooth.
4. Optionally connect the Ultimaker 2+ through USB serial.
5. Record hand movements using the smartwatch or draw directly using a mouse or touchscreen.
6. Visualize and edit the recorded drawing paths.
7. Generate and export the corresponding G-code file.
8. Transfer the exported G-code to the printer for execution.

## Technologies and Tools

- JavaScript
- Python (planned for motion-data processing and experimentation)
- HTML5 and CSS3
- Bangle.js
- Accelerometer and Magnetometer
- Web Bluetooth API
- Web Serial API
- HTML Canvas
- G-code
- Ultimaker 2+

## Current Status and Next Steps

- [x] Collect accelerometer data from the Bangle.js smartwatch.
- [x] Establish a communication method for transmitting smartwatch data.
- [x] Implement the web-based Motion Plotter frontend.
- [x] Integrate smartwatch and printer connection options.
- [x] Implement mouse/touch-based drawing as an alternative input method.
- [x] Implement drawing-path recording and editing.
- [x] Implement G-code generation and export.
- [ ] Investigate and implement a reliable approach for compensating for smartwatch rotation and orientation changes.
- [ ] Evaluate the accuracy of motion-to-coordinate transformations.
- [ ] Test Bluetooth and USB serial communication with the actual hardware.
- [ ] Validate generated G-code, printer-bed boundaries, extrusion, temperatures, and homing behaviour.
- [ ] Evaluate the complete workflow through physical printing experiments.

## Repository

[Automated Smartwatch Activity Replication — GitHub](https://github.com/HammadKhaan/automated-smartwatch-activity-replication)
