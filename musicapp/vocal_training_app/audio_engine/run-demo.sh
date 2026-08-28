#!/bin/bash

# Quick script to run the macOS piano demo
# Shows real-time callbacks as notes play

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Check if build directory exists
if [ ! -f "build/piano_demo" ]; then
  echo "❌ Demo not found. Please run ./build-all.sh first"
  exit 1
fi

echo ""
echo "🎹 Running Audio Sequencer Piano Demo"
echo "======================================"
echo ""
echo "This demo plays a C9 jazz voicing with real-time callback output."
echo "You should see notes print in real-time as they play via callbacks."
echo ""
echo "Expected output:"
echo "  🎶 piano - E4 (329.63 Hz) @ 0.0s"
echo "  🎶 piano - G4 (392.00 Hz) @ 0.0s"
echo "  🎶 piano - B4 (493.88 Hz) @ 0.0s"
echo "  🎶 piano - D5 (587.33 Hz) @ 0.0s"
echo "  ... and more as the arpeggio plays"
echo ""
echo "Starting playback in 2 seconds..."
sleep 2

echo ""
./build/piano_demo

echo ""
echo "✅ Demo complete!"
