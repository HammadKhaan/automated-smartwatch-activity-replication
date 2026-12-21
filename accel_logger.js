
// Bangle.js 1 - 100Hz Accelerometer Recorder
// BTN1 = Start / Stop

var FILE = "accel.csv";
var recording = false;
var f, buf = "";
var count = 0, startTime, lastTime;

// KX023 setup
var i2c = new I2C();
i2c.setup({ scl: D14, sda: D15 });

function rd(reg) {
  i2c.writeTo(0x1E, reg); //set to zero(reset)
  return i2c.readFrom(0x1E, 1)[0];
}

function wr(reg, val) {
  i2c.writeTo(0x1E, reg, val);
}

function setODR(rate) {
  var c = rd(0x18);
  wr(0x18, c & 0x7F); // Standby
  wr(0x1B, (rd(0x1B) & 0xF0) | rate);
  wr(0x18, c | 0x80); // Operating
}

function draw() {
  g.clear();
  g.setFont("6x8", 3);
  g.setFontAlign(0, 0);
  g.drawString(recording ? "RECORDING" : "STOPPED", 120, 55);
  g.drawString(count + " samples", 120, 110);
  g.setFont("6x8", 2);
  g.drawString(recording ? "100 Hz" : "BTN1: Start/Stop", 120, 160);
  g.flip();
}

function onAccel(a) {
  var t = getTime();
  count++;
  lastTime = t;

  buf += (t - startTime).toFixed(5) + "," +
    a.x.toFixed(5) + "," +
    a.y.toFixed(5) + "," +
    a.z.toFixed(5) + "\n";

  if (count % 10 === 0) {
    f.write(buf);
    buf = "";
  }
}

function start() {
  require("Storage").erase(FILE);
  f = require("Storage").open(FILE, "w");
  f.write("Time,X,Y,Z\n");

  count = 0;
  buf = "";
  startTime = getTime();
  lastTime = startTime;

  Bangle.setPollInterval(10);
  setODR(0x03);

  Bangle.setLCDPower(true);
  Bangle.setLCDTimeout(0);

  Bangle.on("accel", onAccel);
  recording = true;
  draw();
}

function stop() {
  Bangle.removeListener("accel", onAccel);

  if (buf) f.write(buf);
  buf = "";

  recording = false;

  setODR(0x00);
  Bangle.setPollInterval(80);
  Bangle.setLCDTimeout(10);

  draw();
}

setWatch(function() {
  if (recording) stop();
  else start();
}, BTN1, { repeat: true, edge: "rising", debounce: 50 });

draw();
