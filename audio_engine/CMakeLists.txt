cmake_minimum_required(VERSION 3.16)
project(audio_sequencer)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Core sequencer library
set(AUDIO_SEQUENCER_SOURCES
  src/sequencer.cpp
  src/scheduler.cpp
  src/mixer.cpp
  src/audio_backend.cpp
  src/sample_synthesizer.cpp
  src/sample_loader.cpp
  src/piano_instrument.cpp
  src/drum_synthesizer.cpp
  src/sequencer_c.cpp
)

# Platform-specific backends
if(APPLE AND NOT CMAKE_SYSTEM_NAME STREQUAL "iOS")
  # macOS backend using Core Audio
  list(APPEND AUDIO_SEQUENCER_SOURCES src/audio_backend_macos.cpp)
  message(STATUS "Building macOS backend with Core Audio")
elseif(CMAKE_SYSTEM_NAME STREQUAL "Android")
  # Android backend using Oboe
  list(APPEND AUDIO_SEQUENCER_SOURCES src/audio_backend_android.cpp)
  message(STATUS "Building Android backend with Oboe")
endif()

add_library(audio_sequencer STATIC ${AUDIO_SEQUENCER_SOURCES})

target_include_directories(audio_sequencer PUBLIC
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

# Shared library for Android (JNI/NDK)
if(CMAKE_SYSTEM_NAME STREQUAL "Android")
  add_library(audio_sequencer_shared SHARED ${AUDIO_SEQUENCER_SOURCES})

  target_include_directories(audio_sequencer_shared PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/include
  )

  set_target_properties(audio_sequencer_shared PROPERTIES
    OUTPUT_NAME "audio_sequencer"
  )
endif()

# Fetch Oboe for Android builds
if(CMAKE_SYSTEM_NAME STREQUAL "Android")
  include(FetchContent)
  FetchContent_Declare(oboe
    URL https://github.com/google/oboe/archive/refs/tags/1.8.1.zip
  )
  FetchContent_MakeAvailable(oboe)
  target_link_libraries(audio_sequencer PUBLIC oboe)
  target_link_libraries(audio_sequencer_shared PUBLIC oboe)
endif()

# Link Core Audio framework on macOS
if(APPLE AND NOT CMAKE_SYSTEM_NAME STREQUAL "iOS")
  target_link_libraries(audio_sequencer PUBLIC
    "-framework CoreAudio"
    "-framework CoreFoundation"
    "-framework AudioToolbox"
  )
endif()

# Testing
enable_testing()
find_package(GTest)

if(GTest_FOUND)
  add_executable(audio_sequencer_tests
    tests/test_state_transitions.cpp
    tests/test_timing_calculations.cpp
    tests/test_tempo_changes.cpp
    tests/test_note_triggering.cpp
    tests/test_live_triggers.cpp
  )

  target_link_libraries(audio_sequencer_tests
    audio_sequencer
    GTest::GTest
    GTest::Main
  )

  target_include_directories(audio_sequencer_tests PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/include
    ${CMAKE_CURRENT_SOURCE_DIR}/tests
  )

  add_test(
    NAME AudioSequencerTests
    COMMAND audio_sequencer_tests
  )
else()
  message(STATUS "GTest not found - skipping test build")
endif()

# Demo executables
add_executable(sequencer_demo
  src/main.cpp
)

target_link_libraries(sequencer_demo
  audio_sequencer
)

target_include_directories(sequencer_demo PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(piano_demo
  src/demos/piano_demo.cpp
)

target_link_libraries(piano_demo
  audio_sequencer
)

target_include_directories(piano_demo PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(drum_demo
  src/demos/drum_demo.cpp
)

target_link_libraries(drum_demo
  audio_sequencer
)

target_include_directories(drum_demo PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(hihat_trigger
  src/demos/hihat_trigger.cpp
)

target_link_libraries(hihat_trigger
  audio_sequencer
)

target_include_directories(hihat_trigger PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(hihat_ultra
  src/demos/hihat_ultra.cpp
)

target_link_libraries(hihat_ultra
  audio_sequencer
)

target_include_directories(hihat_ultra PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(piano_trigger
  src/demos/piano_trigger.cpp
)

target_link_libraries(piano_trigger
  audio_sequencer
)

target_include_directories(piano_trigger PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(piano_samples_trigger
  src/demos/piano_samples_trigger.cpp
)

target_link_libraries(piano_samples_trigger
  audio_sequencer
)

target_include_directories(piano_samples_trigger PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)
