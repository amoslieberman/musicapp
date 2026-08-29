cmake_minimum_required(VERSION 3.16)
project(audio_sequencer_wasm)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# WASM module - only build the WASM binary, nothing else
add_executable(audio_sequencer_wasm.js
  ../src/sequencer.cpp
  ../src/scheduler.cpp
  ../src/mixer.cpp
  ../src/sample_synthesizer.cpp
  ../src/sample_loader.cpp
  ../src/piano_instrument.cpp
  ../src/drum_synthesizer.cpp
  ../src/wasm_bindings.cpp
)

target_include_directories(audio_sequencer_wasm.js PUBLIC
  ${CMAKE_CURRENT_SOURCE_DIR}/../include
)

# Emscripten-specific flags
set_target_properties(audio_sequencer_wasm.js PROPERTIES
  SUFFIX ".js"
  PREFIX ""
)

target_link_options(audio_sequencer_wasm.js PRIVATE
  -sWASM=1
  -sALLOW_MEMORY_GROWTH=1
  -sINITIAL_MEMORY=67108864
  -sEXPORTED_FUNCTIONS=_malloc,_free,_sequencer_create,_sequencer_delete,_sequencer_initialize,_sequencer_play,_sequencer_pause,_sequencer_resume,_sequencer_stop,_sequencer_triggerNote,_sequencer_setTempo,_sequencer_getPosition,_sequencer_isPlaying,_sequencer_getState,_mixer_fillBuffer,_sequencer_tick,_allocate_buffer,_free_buffer
  -sEXPORTED_RUNTIME_METHODS=ccall,cwrap,getValue,setValue,allocateUTF8,stringToUTF8,UTF8ToString
  -sMODULARIZE=1
  -sEXPORT_NAME=AudioSequencer
)
