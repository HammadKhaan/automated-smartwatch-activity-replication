// Bangle.js Compass Sender
// Stand-in for motion-sender.js on a watch whose accelerometer is broken.
// Sends the same "x,y" lines (-100..100) over the built-in Nordic UART, but
// driven by the magnetometer: turning or tilting the watch away from the
// position it was in when recording started moves the cursor.
//
// The direction the cursor moves depends on which way you face (it follows the
// Earth's magnetic field), and nearby metal, magnets and motors (the printer!)
// bend the field, so keep the watch away from them.

// Raw magnetometer change (in sensor units) that maps to the full -100..100.
// Raise it if the cursor jumps to the edge too easily, lower it if it barely moves.
var FULL_SCALE = 150;
var DEAD_ZONE = 5;   // output values smaller than this are sent as 0 (sensor noise)
var alpha = 0.25;    // smoothing factor (0 = very smooth, 1 = raw)
// Direction of each axis: set to 1 or -1 to flip that axis
var DIR_X = -1;
var DIR_Y = -1;

var W = g.getWidth();
var H = g.getHeight();

var recording = false;
var ref = null;      // raw reading when recording started (the "centre" position)
var smoothX = 0;
var smoothY = 0;
var lastDraw = 0;

Bangle.setLCDPower(1);
Bangle.setLCDBrightness(1);
Bangle.setLCDTimeout(0); // never turn off
Bangle.setCompassPower(1);

function clamp(v) {
  return Math.max(-100, Math.min(100, v));
}

function onMag(m) {
  if (!recording) return;

  // First reading after starting becomes the centre
  if (!ref) {
    ref = { x: m.x, y: m.y };
    smoothX = 0;
    smoothY = 0;
  }

  var rawX = clamp(DIR_X * (m.x - ref.x) / FULL_SCALE * 100);
  var rawY = clamp(DIR_Y * (m.y - ref.y) / FULL_SCALE * 100);

  smoothX = alpha * rawX + (1 - alpha) * smoothX;
  smoothY = alpha * rawY + (1 - alpha) * smoothY;

  var sendX = Math.round(Math.abs(smoothX) < DEAD_ZONE ? 0 : smoothX);
  var sendY = Math.round(Math.abs(smoothY) < DEAD_ZONE ? 0 : smoothY);

  Bluetooth.println(sendX + "," + sendY);

  // Show the values on the watch too, a few times a second
  var now = Date.now();
  if (now - lastDraw > 250) {
    lastDraw = now;
    g.clearRect(0, H - 40, W - 1, H - 1);
    g.setFont("Vector", 20);
    g.setColor(1, 1, 1);
    g.setFontAlign(0, 0);
    g.drawString(sendX + " , " + sendY, W / 2, H - 20);
    g.flip();
  }
}

function showScreen(title, subtitle, color) {
  g.clear(1);
  g.setFontAlign(0, 0);
  g.setFont("Vector", 24);
  g.setColor(color[0], color[1], color[2]);
  g.drawString(title, W / 2, H / 2 - 20);
  g.setFont("Vector", 16);
  g.setColor(1, 1, 1);
  g.drawString(subtitle, W / 2, H / 2 + 15);
  g.flip();
}

// Toggle recording with button press. Each start re-centres on the current position.
function toggleRecording() {
  recording = !recording;
  if (recording) {
    ref = null;
    showScreen("RECORDING", "Turn/tilt to draw", [0, 1, 0]);
    Bangle.buzz(200);
  } else {
    showScreen("PAUSED", "Press BTN1", [1, 0, 0]);
    Bangle.buzz(100);
  }
}

Bangle.on('mag', onMag);

// Button to start/stop (polling BTN1 since setWatch is unreliable on this unit)
var btnPressed = false;
setInterval(function() {
  var btn = digitalRead(BTN1);
  if (btn && !btnPressed) toggleRecording();
  btnPressed = btn;
}, 200);

showScreen("Compass", "Press BTN1", [1, 1, 1]);
