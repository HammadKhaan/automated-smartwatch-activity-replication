// Wires the watch, printer and bed view to the page.
(function () {
  'use strict';

  const { BED, mapRange, clamp, buildGcodeFile } = window.Gcode;
  const { Watch, Printer, BedView } = window;

  const MAX_LOG_LINES = 200;

  const $ = (id) => document.getElementById(id);
  const el = {
    pillWatch: $('pillWatch'),
    pillWatchText: $('pillWatchText'),
    pillPrinter: $('pillPrinter'),
    pillPrinterText: $('pillPrinterText'),
    pointCount: $('pointCount'),
    supportNotice: $('supportNotice'),

    watchStatus: $('watchStatus'),
    btnWatch: $('btnWatch'),
    printerStatus: $('printerStatus'),
    nozzleTemp: $('nozzleTemp'),
    bedTemp: $('bedTemp'),
    queueLen: $('queueLen'),
    btnPrinter: $('btnPrinter'),
    btnHeat: $('btnHeat'),
    btnEStop: $('btnEStop'),

    btnRecord: $('btnRecord'),
    btnRecordLabel: $('btnRecordLabel'),
    btnUndo: $('btnUndo'),
    btnClear: $('btnClear'),
    btnExport: $('btnExport'),
    canvas: $('bed'),
    recBadge: $('recBadge'),
    bedHint: $('bedHint'),

    valX: $('valX'),
    valY: $('valY'),
    gaugeX: $('gaugeX'),
    gaugeY: $('gaugeY'),
    posX: $('posX'),
    posY: $('posY'),

    lineWidth: $('lineWidth'),
    lineWidthVal: $('lineWidthVal'),
    printSpeed: $('printSpeed'),
    heatToggle: $('heatToggle'),

    log: $('log'),
    btnClearLog: $('btnClearLog'),
  };

  const watch = new Watch();
  const printer = new Printer();
  const view = new BedView(el.canvas, BED);

  const state = {
    paths: [],          // completed strokes, each an array of {x, y} in mm
    currentPath: [],    // stroke being drawn
    cursor: { x: BED.x / 2, y: BED.y / 2 },
    recording: false,   // watch-driven recording session
    pointerId: null,    // active mouse/touch stroke (demo mode)
  };

  const isDrawing = () => state.recording || state.pointerId !== null;
  const pointCount = () => state.paths.reduce((n, p) => n + p.length, 0) + state.currentPath.length;
  const feedRate = () => parseInt(el.printSpeed.value, 10) || 1500;

  function commitCurrentPath() {
    if (state.currentPath.length > 1) state.paths.push(state.currentPath);
    state.currentPath = [];
  }

  // ---------- rendering ----------

  function render() {
    view.render({
      paths: state.paths,
      currentPath: state.currentPath,
      cursor: state.cursor,
      active: isDrawing(),
      lineWidth: parseInt(el.lineWidth.value, 10),
    });
  }

  function setStatus(target, textEl, stateName, text) {
    target.dataset.state = stateName;
    textEl.textContent = text;
  }

  function syncUI() {
    // Watch
    const watchState = state.recording ? 'rec' : watch.state;
    const watchText = state.recording ? 'Recording…' : watch.statusText;
    setStatus(el.pillWatch, el.pillWatchText, watchState, watchText);
    setStatus(el.watchStatus, el.watchStatus, watchState, watchText);
    el.btnWatch.textContent = watch.connected ? 'Disconnect' : watch.state === 'busy' ? 'Connecting…' : 'Connect watch';
    el.btnWatch.classList.toggle('btn-primary', !watch.connected);
    el.btnWatch.disabled = !Watch.supported || watch.state === 'busy';

    // Printer
    setStatus(el.pillPrinter, el.pillPrinterText, printer.state, printer.statusText);
    setStatus(el.printerStatus, el.printerStatus, printer.state, printer.statusText);
    el.btnPrinter.textContent = printer.connected ? 'Disconnect' : (printer.state === 'busy' ? 'Connecting…' : 'Connect printer');
    el.btnPrinter.classList.toggle('btn-primary', !printer.connected);
    el.btnPrinter.disabled = !Printer.supported || (printer.state === 'busy' && !printer.connected);
    el.btnHeat.disabled = !printer.connected;
    el.btnEStop.disabled = !printer.connected;

    // Drawing tools
    el.btnRecord.disabled = !watch.connected;
    el.btnRecord.classList.toggle('is-recording', state.recording);
    el.btnRecordLabel.textContent = state.recording ? 'Stop' : 'Record';
    const canEdit = state.paths.length > 0 && !isDrawing();
    el.btnUndo.disabled = !canEdit;
    el.btnClear.disabled = !canEdit;
    el.btnExport.disabled = !canEdit;

    el.recBadge.hidden = !isDrawing();
    el.bedHint.hidden = watch.connected || state.paths.length > 0 || isDrawing();
    el.canvas.classList.toggle('can-draw', !watch.connected);
    el.pointCount.textContent = pointCount();
  }

  function setGauge(fill, value) {
    const v = clamp(value, -100, 100);
    fill.style.left = (v >= 0 ? 50 : 50 + v / 2) + '%';
    fill.style.width = Math.abs(v) / 2 + '%';
  }

  function showTilt(x, y) {
    el.valX.textContent = x;
    el.valY.textContent = y;
    setGauge(el.gaugeX, x);
    setGauge(el.gaugeY, y);
  }

  function showPosition() {
    el.posX.textContent = state.cursor.x.toFixed(1);
    el.posY.textContent = state.cursor.y.toFixed(1);
  }

  // ---------- log ----------

  function appendLog(kind, text) {
    const nearBottom = el.log.scrollHeight - el.log.scrollTop - el.log.clientHeight < 24;

    const li = document.createElement('li');
    li.className = 'log-' + kind;
    const time = document.createElement('time');
    time.textContent = new Date().toLocaleTimeString([], { hour12: false });
    const tag = document.createElement('span');
    tag.className = 'log-tag';
    tag.textContent = { tx: '→', rx: '←', info: '•', warn: '!', error: '✕' }[kind] || '•';
    const msg = document.createElement('span');
    msg.className = 'log-msg';
    msg.textContent = text;
    li.append(time, tag, msg);
    el.log.append(li);

    while (el.log.childElementCount > MAX_LOG_LINES) el.log.firstElementChild.remove();
    if (nearBottom) el.log.scrollTop = el.log.scrollHeight;
  }

  // ---------- watch motion ----------

  function handleSample({ x: tiltX, y: tiltY }) {
    showTilt(tiltX, tiltY);

    // Tilt angle maps directly to a bed position.
    // X is inverted so tilting right moves right; tilting forward moves up the bed.
    const lo = BED.margin;
    state.cursor = {
      x: clamp(mapRange(-tiltX, -100, 100, lo, BED.x - lo), lo, BED.x - lo),
      y: clamp(mapRange(tiltY, -100, 100, lo, BED.y - lo), lo, BED.y - lo),
    };
    showPosition();

    if (state.recording) {
      printer.moveTo(state.cursor.x, state.cursor.y, feedRate());
      state.currentPath.push({ ...state.cursor });
      el.pointCount.textContent = pointCount();
    }

    render();
  }

  // ---------- recording ----------

  function startRecording() {
    if (state.recording || !watch.connected) return;
    state.recording = true;
    state.currentPath = [];
    if (printer.connected) printer.init(el.heatToggle.checked);
    syncUI();
    render();
  }

  function stopRecording() {
    if (!state.recording) return;
    state.recording = false;
    commitCurrentPath();
    printer.endSession();
    syncUI();
    render();
  }

  function undoLast() {
    if (isDrawing() || state.paths.length === 0) return;
    state.paths.pop();
    syncUI();
    render();
  }

  function clearDrawing() {
    if (isDrawing()) return;
    state.paths = [];
    state.currentPath = [];
    state.cursor = { x: BED.x / 2, y: BED.y / 2 };
    showPosition();
    syncUI();
    render();
  }

  function exportGcode() {
    if (state.paths.length === 0) return;
    const text = buildGcodeFile(state.paths, { feedRate: feedRate() });
    const filename = `smartwatch_drawing_${Date.now()}.gcode`;

    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    // Revoking straight away can cancel the download in some browsers
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    appendLog('info', `Exported ${state.paths.length} path(s) to ${filename}`);
  }

  // ---------- mouse / touch drawing (when no watch is connected) ----------

  el.canvas.addEventListener('pointerdown', (e) => {
    if (watch.connected || state.pointerId !== null || e.button !== 0) return;
    e.preventDefault();
    el.canvas.setPointerCapture(e.pointerId);
    state.pointerId = e.pointerId;
    state.cursor = view.toBed(e.clientX, e.clientY, BED.margin);
    state.currentPath = [{ ...state.cursor }];
    showPosition();
    syncUI();
    render();
  });

  el.canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== state.pointerId) return;
    state.cursor = view.toBed(e.clientX, e.clientY, BED.margin);
    state.currentPath.push({ ...state.cursor });
    printer.moveTo(state.cursor.x, state.cursor.y, feedRate());
    showPosition();
    el.pointCount.textContent = pointCount();
    render();
  });

  function endPointerStroke(e) {
    if (e.pointerId !== state.pointerId) return;
    state.pointerId = null;
    commitCurrentPath();
    syncUI();
    render();
  }
  el.canvas.addEventListener('pointerup', endPointerStroke);
  el.canvas.addEventListener('pointercancel', endPointerStroke);

  // ---------- controls ----------

  el.btnWatch.addEventListener('click', () => (watch.connected ? watch.disconnect() : watch.connect()));
  el.btnPrinter.addEventListener('click', () => (printer.connected ? printer.disconnect() : printer.connect()));
  el.btnHeat.addEventListener('click', () => printer.heat());
  el.btnEStop.addEventListener('click', () => printer.emergencyStop());
  el.btnRecord.addEventListener('click', () => (state.recording ? stopRecording() : startRecording()));
  el.btnUndo.addEventListener('click', undoLast);
  el.btnClear.addEventListener('click', clearDrawing);
  el.btnExport.addEventListener('click', exportGcode);
  el.btnClearLog.addEventListener('click', () => el.log.replaceChildren());

  el.lineWidth.addEventListener('input', () => {
    el.lineWidthVal.textContent = el.lineWidth.value;
    render();
  });

  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest('input, textarea, select');
    if (!typing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoLast();
    }
  });

  // ---------- device events ----------

  watch.addEventListener('status', syncUI);
  watch.addEventListener('sample', (e) => handleSample(e.detail));
  watch.addEventListener('disconnected', () => {
    stopRecording();
    syncUI();
  });
  watch.addEventListener('log', (e) => appendLog(e.detail.kind, e.detail.text));

  printer.addEventListener('status', syncUI);
  printer.addEventListener('log', (e) => appendLog(e.detail.kind, e.detail.text));
  printer.addEventListener('queue', (e) => {
    el.queueLen.textContent = e.detail.length;
  });
  printer.addEventListener('temperature', (e) => {
    const fmt = (t) => (t == null ? '--' : Math.round(t) + '°C');
    el.nozzleTemp.textContent = fmt(e.detail.nozzle);
    el.bedTemp.textContent = fmt(e.detail.bed);
  });

  // ---------- init ----------

  const missing = [];
  if (!Watch.supported) missing.push('Web Bluetooth (watch)');
  if (!Printer.supported) missing.push('Web Serial (printer)');
  if (missing.length) {
    el.supportNotice.textContent =
      `This browser doesn't support ${missing.join(' or ')}. Use Chrome or Edge on desktop. ` +
      'You can still draw with the mouse and export G-code.';
    el.supportNotice.hidden = false;
  }

  showPosition();
  syncUI();
  render();
})();
