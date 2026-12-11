from experiments import *
import glob
import os
import select
import subprocess
import time

PORT = sorted(glob.glob("/dev/ttyACM*"))[0]

SETUP = [
    "G28",  # home all axes
    "G90",  # absolute, just for going to center
    "G1 X110 Y110  F1000",  # center
    "M400",
    "G91",  # relative mode from here on
]
EXPERIMENTS = EXPERIMENT4

# Relative moves: +40 out, -40 back = center again
#
# ["M203 X20", "M201 X500", "G1 X10 F1200", "M400", "G1 X-10 F300", "M400"],
# ["M203 X40", "M201 X500", "G1 X10 F2400", "M400", "G1 X-10 F300", "M400"],
# ["M203 X40", "M201 X500", "G1 X10 F3000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X60", "M201 X500", "G1 X10 F4000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X60", "M201 X500", "G1 X10 F5000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X60", "M201 X500", "G1 X10 F6000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X60", "M201 X500", "G1 X10 F7000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X60", "M201 X500", "G1 X10 F8000", "M400", "G1 X-10 F300", "M400"],
# ["M203 X40", "M201 X500", "G1 X10 F9000", "M400", "G1 X-10 F300", "M400"],

subprocess.run(["stty", "-F", PORT, "250000", "raw", "-echo", "-hupcl"], check=True)
fd = os.open(PORT, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
time.sleep(2)


def run(gcode, timeout=120):
    print(">>", gcode)
    os.write(fd, (gcode + "\r").encode())
    buf = b""
    start = time.monotonic()
    while time.monotonic() - start < timeout:
        if not select.select([fd], [], [], 0.1)[0]:
            continue
        try:
            buf += os.read(fd, 4096)
        except BlockingIOError:
            continue
        while b"\n" in buf:
            line, buf = buf.split(b"\n", 1)
            line = line.decode(errors="replace").strip()
            if not line:
                continue
            print("<<", line)
            if line.lower() == "ok":
                return
            if line.lower().startswith("error"):
                raise RuntimeError(line)
    raise TimeoutError(f"No OK for: {gcode}")


try:
    for g in SETUP:
        run(g)

    for exp in EXPERIMENTS:
        for g in exp:
            run(g)
        time.sleep(0.5)

    print("Done.")
finally:
    os.close(fd)
