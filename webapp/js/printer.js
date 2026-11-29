// Ultimaker 2+ over USB using the Web Serial API.
// Sends one G-code command at a time and waits for the firmware's "ok".
//
// Events (all CustomEvent):
//   status       detail: { state: 'off'|'busy'|'ok'|'error', text }
//   temperature  detail: { nozzle, bed }   (°C, or null)
//   queue        detail: { length }
//   log          detail: { kind: 'tx'|'rx'|'info'|'warn'|'error', text }
(function (global) {
  'use strict';

  const { BED, PRINT, EXTRUSION_PER_MM } = global.Gcode;

  const BAUD_RATE = 250000;       // Ultimaker 2+ default
  const SEND_INTERVAL_MS = 80;    // throttle between live moves
  const MIN_MOVE_MM = 0.5;        // ignore moves smaller than this
  const OK_TIMEOUT_MS = 10000;    // unstick the queue if "ok" never arrives
  const TEMP_POLL_MS = 3000;
  const LONG_COMMANDS = /^(G28|M109|M190)\b/; // homing and heat waits can take minutes

  class Printer extends EventTarget {
    static get supported() {
      return 'serial' in navigator;
    }

    constructor() {
      super();
      this.port = null;
      this.writer = null;
      this.reader = null;
      this.readableClosed = null;
      this.writableClosed = null;

      this.connected = false;
      this.initialized = false; // homed + positioned, ready for live moves
      this.session = 0;         // bumps on every init/stop so a stale "init done" is ignored
      this.closing = false;

      this.queue = [];
      this.waitingForOk = false;
      this.okTimer = null;
      this.pollTimer = null;
      this.lineBuffer = '';

      this.totalExtruded = 0;
      this.last = { x: BED.x / 2, y: BED.y / 2 };
      this.lastSendTime = 0;

      this.nozzleTemp = null;
      this.bedTemp = null;

      this.state = 'off';
      this.statusText = 'Disconnected';

      if (Printer.supported) {
        navigator.serial.addEventListener('disconnect', (event) => {
          if (event.target === this.port) {
            this.log('warn', 'USB cable unplugged');
            this.disconnect();
          }
        });
      }
    }

    // ---------- events ----------

    emit(type, detail) {
      this.dispatchEvent(new CustomEvent(type, { detail }));
    }

    setStatus(state, text) {
      this.state = state;
      this.statusText = text;
      this.emit('status', { state, text });
    }

    log(kind, text) {
      this.emit('log', { kind, text });
    }

    // ---------- connection ----------

    async connect() {
      if (this.connected || this.state === 'busy') return;
      this.setStatus('busy', 'Connecting…');

      let port;
      try {
        port = await navigator.serial.requestPort();
      } catch (err) {
        // User closed the port picker
        this.setStatus('off', 'Disconnected');
        return;
      }

      try {
        await port.open({ baudRate: BAUD_RATE });

        const encoder = new TextEncoderStream();
        this.writableClosed = encoder.readable.pipeTo(port.writable);
        this.writer = encoder.writable.getWriter();

        const decoder = new TextDecoderStream();
        this.readableClosed = port.readable.pipeTo(decoder.writable);
        this.reader = decoder.readable.getReader();

        this.port = port;
        this.connected = true;

        this.pollTimer = setInterval(() => {
          if (this.connected && !this.waitingForOk && this.queue.length === 0) {
            this.send('M105', { quiet: true });
          }
        }, TEMP_POLL_MS);

        this.setStatus('ok', 'Connected');
        this.log('info', `Serial port open at ${BAUD_RATE} baud`);
        this.readLoop();
      } catch (err) {
        this.log('error', 'Connection failed: ' + err.message);
        await this.teardown(port);
        this.setStatus('error', 'Failed — ' + err.message);
      }
    }

    async disconnect() {
      if (this.closing) return;
      const port = this.port;
      await this.teardown(port);
      this.setStatus('off', 'Disconnected');
    }

    async teardown(port) {
      this.closing = true;
      this.connected = false;
      this.initialized = false;
      this.session++;

      clearInterval(this.pollTimer);
      clearTimeout(this.okTimer);
      this.pollTimer = null;
      this.okTimer = null;
      this.queue = [];
      this.waitingForOk = false;
      this.lineBuffer = '';
      this.emit('queue', { length: 0 });

      const { reader, writer } = this;
      this.reader = null;
      this.writer = null;
      this.port = null;

      // Streams must be released before the port can close
      try { if (reader) await reader.cancel(); } catch (e) { /* already closed */ }
      try { if (this.readableClosed) await this.readableClosed; } catch (e) { /* aborted by cancel */ }
      try { if (writer) await writer.close(); } catch (e) { /* already closed */ }
      try { if (this.writableClosed) await this.writableClosed; } catch (e) { /* already closed */ }
      try { if (port) await port.close(); } catch (e) { /* already closed */ }
      this.readableClosed = null;
      this.writableClosed = null;

      this.nozzleTemp = null;
      this.bedTemp = null;
      this.emit('temperature', { nozzle: null, bed: null });
      this.closing = false;
    }

    async readLoop() {
      try {
        while (this.connected && this.reader) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (!value) continue;

          this.lineBuffer += value;
          const lines = this.lineBuffer.split('\n');
          this.lineBuffer = lines.pop(); // keep the incomplete tail
          for (const line of lines) this.handleLine(line.trim());
        }
      } catch (err) {
        if (this.connected) {
          this.log('error', 'Serial read error: ' + err.message);
          this.disconnect();
        }
      }
    }

    handleLine(line) {
      if (!line) return;

      const nozzle = line.match(/T:([\d.]+)/);
      const bed = line.match(/B:([\d.]+)/);
      const isTempReport = nozzle && /^(ok\s*)?T:/.test(line);
      if (!isTempReport) this.log('rx', line);

      // "ok", "ok T:20.0 ...", or "start" after a reset
      if (line.startsWith('ok') || line === 'start') {
        this.waitingForOk = false;
        clearTimeout(this.okTimer);
        this.pump();
      }

      if (nozzle) {
        this.nozzleTemp = parseFloat(nozzle[1]);
        if (bed) this.bedTemp = parseFloat(bed[1]);
        this.emit('temperature', { nozzle: this.nozzleTemp, bed: this.bedTemp });
      }
    }

    // ---------- command queue ----------

    send(cmd, { quiet = false } = {}) {
      if (!this.connected || !this.writer) return;
      this.queue.push({ cmd, quiet });
      this.emit('queue', { length: this.queue.length });
      this.pump();
    }

    // Run a callback once every command queued before it has been acknowledged
    queueAction(action) {
      if (!this.connected) return;
      this.queue.push({ action });
      this.pump();
    }

    async pump() {
      while (!this.waitingForOk && this.queue.length > 0 && this.connected && this.writer) {
        const entry = this.queue.shift();
        this.emit('queue', { length: this.queue.length });

        if (entry.action) {
          entry.action();
          continue;
        }

        this.waitingForOk = true; // set before awaiting so concurrent pumps stop here
        clearTimeout(this.okTimer);
        if (!LONG_COMMANDS.test(entry.cmd)) {
          this.okTimer = setTimeout(() => {
            if (!this.waitingForOk) return;
            this.log('warn', `No "ok" for ${entry.cmd} within ${OK_TIMEOUT_MS / 1000} s — continuing`);
            this.waitingForOk = false;
            this.pump();
          }, OK_TIMEOUT_MS);
        }

        try {
          await this.writer.write(entry.cmd + '\n');
          if (!entry.quiet) this.log('tx', entry.cmd);
        } catch (err) {
          this.log('error', 'Serial write error: ' + err.message);
          this.waitingForOk = false;
          this.disconnect();
          return;
        }
      }
    }

    // ---------- printer operations ----------

    // Home and move to the start position. Heating and priming are optional:
    // for a motion-only test the nozzle stays cold and the firmware suppresses
    // extrusion below its minimum temperature, so only X/Y motion happens.
    init(withHeating) {
      if (!this.connected) return;
      const session = ++this.session;
      this.initialized = false;
      this.setStatus('busy', 'Initializing…');

      this.send('G21'); // millimetres
      this.send('G90'); // absolute positioning
      this.send('G28'); // home all axes

      if (withHeating) {
        this.send(`M104 S${PRINT.nozzleTemp}`); // start nozzle heating (no wait)
        this.send(`M140 S${PRINT.bedTemp}`);    // start bed heating (no wait)
        this.send(`M190 S${PRINT.bedTemp}`);    // wait for bed
        this.send(`M109 S${PRINT.nozzleTemp}`); // wait for nozzle
        this.send('G1 Z5 F3000');
        this.send('G1 X5 Y5 F3000');
        this.send('G1 Z0.3 F1000');
        this.send('G1 X50 E10 F500'); // prime line
        this.send('G1 Z5 F3000');
        this.send('G92 E0');
        this.setStatus('busy', 'Heating…');
      }

      this.send(`G1 Z${PRINT.layerHeight.toFixed(1)} F1000`);
      this.send(`G1 X${(BED.x / 2).toFixed(1)} Y${(BED.y / 2).toFixed(1)} F${PRINT.travelFeed}`);

      this.queueAction(() => {
        if (session !== this.session) return; // recording was stopped meanwhile
        this.initialized = true;
        this.setStatus('ok', 'Ready');
        this.log('info', 'Initialised — following the watch');
      });

      this.totalExtruded = 0;
      this.last = { x: BED.x / 2, y: BED.y / 2 };
    }

    // Stop following the watch and lift the nozzle clear of the drawing
    endSession() {
      if (this.connected && this.initialized) this.send('G1 Z5 F3000');
      this.initialized = false;
      this.session++;
      if (this.connected && this.state !== 'error') this.setStatus('ok', 'Connected');
    }

    // Stream one live X/Y position (throttled, tiny moves skipped)
    moveTo(x, y, feedRate) {
      if (!this.connected || !this.initialized) return;

      const now = Date.now();
      if (now - this.lastSendTime < SEND_INTERVAL_MS) return;

      const dist = Math.hypot(x - this.last.x, y - this.last.y);
      if (dist < MIN_MOVE_MM) return;

      this.totalExtruded += dist * EXTRUSION_PER_MM;
      this.send(`G1 X${x.toFixed(2)} Y${y.toFixed(2)} E${this.totalExtruded.toFixed(4)} F${feedRate}`);

      this.last = { x, y };
      this.lastSendTime = now;
    }

    heat() {
      if (!this.connected) return;
      this.send(`M104 S${PRINT.nozzleTemp}`);
      this.send(`M140 S${PRINT.bedTemp}`);
      this.setStatus('busy', 'Heating…');
    }

    // Bypass the queue: halt immediately, then reset the firmware
    async emergencyStop() {
      if (!this.connected || !this.writer) return;

      this.queue = [];
      this.waitingForOk = false;
      clearTimeout(this.okTimer);
      this.initialized = false;
      this.session++;
      this.emit('queue', { length: 0 });

      try {
        await this.writer.write('M112\n');
        await this.writer.write('M999\n');
        this.log('error', 'EMERGENCY STOP sent (M112, M999)');
      } catch (err) {
        this.log('error', 'Emergency stop failed: ' + err.message);
      }
      this.setStatus('error', 'Emergency stop');
    }
  }

  global.Printer = Printer;
})(window);
