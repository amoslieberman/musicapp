#!/usr/bin/env python3
import os
import base64
import sys

piano_dir = sys.argv[1] if len(sys.argv) > 1 else "/Users/amoslieberman/development/musicapp/audio-sequencer-ui/public/piano"

# Get all MP3 files
samples = {}
for f in sorted(os.listdir(piano_dir)):
    if f.endswith('.mp3'):
        note_name = f.replace('.mp3', '')
        path = os.path.join(piano_dir, f)
        with open(path, 'rb') as fp:
            data = fp.read()
            samples[note_name] = base64.b64encode(data).decode('ascii')
            print(f"Embedded {note_name}: {len(data)} bytes")

# Generate C++ header
header = '#pragma once\n\n#include <string>\n#include <map>\n\nstatic const std::map<std::string, std::string> EMBEDDED_PIANO_SAMPLES = {\n'

for note, b64 in samples.items():
    header += f'  {{""{note}"", ""{b64}""}},\n'

header += '};\n'

output_path = os.path.join(os.path.dirname(__file__), '../include/embedded_piano_samples.h')
with open(output_path, 'w') as f:
    f.write(header)

print(f"\n✅ Generated {output_path}")
print(f"   {len(samples)} samples embedded")
