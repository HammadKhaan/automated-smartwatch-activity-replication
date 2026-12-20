// Bangle.js over Bluetooth LE (Nordic UART service).
// The watch sends one "x,y" line per accelerometer sample, each in -100..100
// (see watch/motion-sender.js, or watch/compass-sender.js for a watch with a
// broken accelerometer).
//
// Events (all CustomEvent):
//   status        detail: { state: 'off'|'busy'|'ok'|'error', text }
//   sample        detail: { x, y }
//   disconnected
//   log           detail: { kind, text }
(function (global) {
  'use strict';

  const UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const UART_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // watch → browser notifications

  class Watch extends EventTarget {
    static get supported() {
      return 'bluetooth' in navigator;
    }

    constructor() {
      super();
      this.device = null;
      this.characteristic = null;
      this.connected = false;
      this.buffer = '';
      this.decoder = new TextDecoder();
      this.state = 'off';
      this.statusText = 'Disconnected';

      this.onData = this.onData.bind(this);
      this.onGattDisconnected = this.onGattDisconnected.bind(this);
    }

    emit(type, detail) {
      this.dispatchEvent(new CustomEvent(type, { detail }));
    }

    setStatus(state, text) {
      this.state = state;
      this.statusText = text;
      this.emit('status', { state, text });
    }

    async connect() {
      if (this.connected || this.state === 'busy') return;
      this.setStatus('busy', 'Connecting…');

      try {
        this.device = await navigator.bluetooth.requestDevice({
          filters: [{ namePrefix: 'Bangle' }],
          optionalServices: [UART_SERVICE],
        });
      } catch (err) {
        // User closed the device picker
        this.device = null;
        this.setStatus('off', 'Disconnected');
        return;
      }

      try {
        this.device.addEventListener('gattserverdisconnected', this.onGattDisconnected);
        const server = await this.device.gatt.connect();
        const service = await server.getPrimaryService(UART_SERVICE);
        this.characteristic = await service.getCharacteristic(UART_TX);
        await this.characteristic.startNotifications();
        this.characteristic.addEventListener('characteristicvaluechanged', this.onData);

        this.connected = true;
        this.buffer = '';
        this.setStatus('ok', 'Connected');
        this.emit('log', { kind: 'info', text: `Watch connected: ${this.device.name || 'Bangle.js'}` });
      } catch (err) {
        this.emit('log', { kind: 'error', text: 'Watch connection failed: ' + err.message });
        if (this.device && this.device.gatt.connected) this.device.gatt.disconnect();
        this.setStatus('error', 'Failed — ' + err.message);
      }
    }

    disconnect() {
      if (this.device && this.device.gatt.connected) {
        this.device.gatt.disconnect(); // fires gattserverdisconnected
      } else {
        this.onGattDisconnected();
      }
    }

    onGattDisconnected() {
      if (this.characteristic) {
        this.characteristic.removeEventListener('characteristicvaluechanged', this.onData);
      }
      const wasConnected = this.connected;
      this.characteristic = null;
      this.connected = false;
      this.buffer = '';
      this.setStatus('off', 'Disconnected');
      if (wasConnected) {
        this.emit('log', { kind: 'warn', text: 'Watch disconnected' });
        this.emit('disconnected');
      }
    }

    onData(event) {
      this.buffer += this.decoder.decode(event.target.value, { stream: true });
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop(); // keep the incomplete tail

      for (const line of lines) {
        // "x,y" — any extra values (older firmware also sent z) are ignored
        const parts = line.trim().split(',');
        if (parts.length < 2) continue;

        const x = parseInt(parts[0], 10);
        const y = parseInt(parts[1], 10);
        if (Number.isNaN(x) || Number.isNaN(y)) continue;

        this.emit('sample', { x, y });
      }
    }
  }

  global.Watch = Watch;
})(window);
