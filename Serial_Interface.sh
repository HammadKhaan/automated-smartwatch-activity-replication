#!/bin/bash

#change device name if needed. `see it in ls /dev/tty*`
DEV="/dev/ttyACM"

# Configure the serial port
stty -F "$DEV" 250000 raw -echo -hupcl

# Open file descriptor 3 for writing to the device
exec 3>"$DEV"

echo "Connected to $DEV. Type commands to send (type 'exit' or 'quit' to stop)."

while true; do
  read -rp "Enter command: " cmd

  # Exit loop on 'exit' or 'quit'
  if [[ "$cmd" == "exit" || "$cmd" == "quit" ]]; then
    echo "Closing connection."
    break
  fi

  # Send command with \r terminator
  echo -e "${cmd}\r" >&3
done

# Close the file descriptor
exec 3>&-
