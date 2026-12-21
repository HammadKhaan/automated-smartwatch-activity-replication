# Automated Smartwatch Activity Replication

A Lab Ubiquitous Systems course project exploring how to reproduce and generate smartwatch activity data. The project has two complementary goals:

1. **Replay recorded movement:** use a 3D printer's actuators, controlled with G-code, to reproduce motion represented by saved smartwatch sensor time series.
2. **Generate simulated activity:** simulate human movements and let users add configurable noise to activity data produced for a connected smartwatch.

The aim is to make wearable activity experiments more repeatable and to explore how physical motion and synthetic sensor data can be used to test activity-tracking systems.

## Project goals

### Recorded motion replay

- Load a saved sensor time series from a smartwatch.
- Translate the recorded motion into a sequence of actuator movements.
- Generate G-code suitable for a compatible 3D-printer-style motion system.
- Replay the sequence to create repeatable physical movement for an attached smartwatch to record.

### Activity simulation and noise

- Simulate human movement for a chosen activity.
- Allow users to configure noise added to the simulated activity data.
- Send or otherwise make generated data available to a connected smartwatch, depending on the supported device and project implementation.

## Conceptual workflow

1. **Provide activity data** — choose a recorded sensor time series or configure a simulated activity.
2. **Prepare the motion or signal** — convert the source into the representation required by the selected replay or simulation workflow.
3. **Configure the experiment** — set the relevant activity, noise, and hardware options supported by the implementation.
4. **Run and observe** — replay the generated G-code or use the simulated data with a connected smartwatch.
5. **Compare results** — inspect the source and collected activity data to evaluate repeatability and differences.

## Repository contents

This repository is being developed. As the implementation grows, this section will describe the code, sample data, hardware documentation, and experiment notes available here.

- `webapp/` — Motion Plotter: browser app that streams Bangle.js tilt data to an Ultimaker 2+ in real time
  - `index.html`, `styles.css` — user interface (light and dark theme, responsive)
  - `js/watch.js` — Bluetooth LE connection to the watch (Nordic UART)
  - `js/printer.js` — USB serial connection to the printer, G-code queue, emergency stop
  - `js/bed-view.js` — canvas rendering of the printer bed, paths and cursor
  - `js/gcode.js` — bed geometry, extrusion maths, path simplification, G-code file export
  - `js/app.js` — wires the devices, recording state and controls together
- `watch/motion-sender.js` — Bangle.js app that streams `x,y` values over Bluetooth
- `accel_logger.js` — Bangle.js app that logs raw accelerometer samples to `accel.csv` on the watch with high sample rate
- `printer` 
  - `printer/main.c` - directory that turns `accel.csv` to gcode file
  - `printer/utils.c` - module with utility functions
## Motion Plotter web app

1. Upload `watch/motion-sender.js` to the Bangle.js with the [Espruino Web IDE](https://www.espruino.com/ide/).
2. Open `webapp/index.html` in Chrome or Edge (Web Bluetooth and Web Serial are required for the devices).
3. Click **Connect watch**, then press the watch button to start streaming.
4. Optionally click **Connect printer** and pick the Ultimaker's USB serial port (250000 baud).
5. Click **Record** and tilt your hand: left/right moves along X, forward/back along Y. Each recording is one continuous line. The printer homes on every Record, and heats first if "Heat nozzle and bed" is ticked.
6. Click **Stop**, then **Export G-code** to save the drawing for printing from an SD card.

Without a watch, you can draw on the bed with the mouse or a finger to try the app out.

## Getting started

Setup and usage instructions will be added once the project's software stack, supported input format, and hardware configuration are finalized.

## Development roadmap

- Document the supported smartwatch data format and preprocessing steps.
- Specify the compatible actuator setup and motion limits.
- Implement and document conversion from sensor samples to G-code.
- Add activity simulation and user-configurable noise options.
- Provide reproducible examples and instructions for collecting and comparing results.

## Contributing

This is a course project. Contributions, suggestions, and issue reports are welcome. Please include enough information to reproduce a bug or understand a proposed change, and do not include private smartwatch recordings in public reports.

## License

No license has been specified yet. Until one is added, all rights remain with the project owners; please contact them before reusing or distributing this project's code or materials.
