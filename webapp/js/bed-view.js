// Renders the printer bed, recorded paths and the live cursor on a canvas.
// Coordinates are in printer millimetres with Y pointing up (origin bottom-left).
// Colours come from CSS custom properties so the view follows light/dark theme.
(function (global) {
  'use strict';

  const { clamp } = global.Gcode;

  const PATH_COLORS = ['#0ea5e9', '#e11d48', '#f59e0b', '#8b5cf6', '#10b981', '#db2777'];

  class BedView {
    constructor(canvas, bed) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.bed = bed;
      this.size = 0;
      this.model = null;

      this.readTheme();
      new ResizeObserver(() => this.resize()).observe(canvas);
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        this.readTheme();
        this.draw();
      });
      this.resize();
    }

    get scale() {
      return this.size / this.bed.x;
    }

    readTheme() {
      const css = getComputedStyle(this.canvas);
      const v = (name) => css.getPropertyValue(name).trim();
      this.theme = {
        bg: v('--bed-bg'),
        grid: v('--bed-grid'),
        gridMajor: v('--bed-grid-major'),
        axis: v('--bed-axis'),
        label: v('--bed-label'),
        cursorIdle: v('--cursor-idle'),
        active: v('--path-active'),
      };
    }

    resize() {
      const size = this.canvas.clientWidth;
      if (!size) return;
      const dpr = window.devicePixelRatio || 1;
      this.size = size;
      this.canvas.width = Math.round(size * dpr);
      this.canvas.height = Math.round(size * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw();
    }

    // Screen position → bed millimetres, clamped to the bed minus a margin
    toBed(clientX, clientY, margin = 0) {
      const rect = this.canvas.getBoundingClientRect();
      const x = (clientX - rect.left) * (this.bed.x / rect.width);
      const y = this.bed.y - (clientY - rect.top) * (this.bed.y / rect.height);
      return {
        x: clamp(x, margin, this.bed.x - margin),
        y: clamp(y, margin, this.bed.y - margin),
      };
    }

    toCanvas(point) {
      return { x: point.x * this.scale, y: (this.bed.y - point.y) * this.scale };
    }

    // model: { paths, currentPath, cursor, active, lineWidth }
    render(model) {
      this.model = model;
      this.draw();
    }

    draw() {
      if (!this.size) return;
      const { ctx, size, theme } = this;

      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, size, size);
      this.drawGrid();

      const m = this.model;
      if (!m) return;

      m.paths.forEach((points, i) => this.drawPath(points, PATH_COLORS[i % PATH_COLORS.length], m.lineWidth, false));
      if (m.currentPath.length > 0) this.drawPath(m.currentPath, theme.active, m.lineWidth, true);
      this.drawCursor(m);
    }

    drawGrid() {
      const { ctx, size, scale, theme, bed } = this;

      // 10 mm grid, stronger every 50 mm
      for (let mm = 0; mm <= bed.x; mm += 10) {
        const pos = Math.round(mm * scale) + 0.5;
        ctx.strokeStyle = mm % 50 === 0 ? theme.gridMajor : theme.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, size);
        ctx.moveTo(0, size - pos);
        ctx.lineTo(size, size - pos);
        ctx.stroke();
      }

      // Centre crosshair
      const c = Math.round(size / 2) + 0.5;
      ctx.strokeStyle = theme.axis;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(c, 0);
      ctx.lineTo(c, size);
      ctx.moveTo(0, c);
      ctx.lineTo(size, c);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = theme.label;
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText('X', size - 16, c - 6);
      ctx.fillText('Y', c + 6, 16);
    }

    drawPath(points, color, lineWidth, glow) {
      if (points.length < 2) return;
      const { ctx } = this;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
      }

      ctx.beginPath();
      const start = this.toCanvas(points[0]);
      ctx.moveTo(start.x, start.y);
      for (let i = 1; i < points.length; i++) {
        const p = this.toCanvas(points[i]);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Start marker
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(start.x, start.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCursor({ cursor, active }) {
      const { ctx, size, theme } = this;
      const { x, y } = this.toCanvas(cursor);
      const color = active ? theme.active : theme.cursorIdle;

      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  global.BedView = BedView;
})(window);
