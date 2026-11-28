cmake_minimum_required(VERSION 3.16)
project(ae_engine LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Pure engine: no I/O, no device, no third-party dependencies.
add_library(ae_engine STATIC
  src/engine.cpp
  src/instrument.cpp
  src/sequencer.cpp
  src/pitch.cpp
)
target_include_directories(ae_engine PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)
target_compile_options(ae_engine PRIVATE -Wall -Wextra)

if(NOT ANDROID)
# Tests (no framework needed).
add_executable(ae_tests tests/test_engine.cpp)
target_link_libraries(ae_tests PRIVATE ae_engine)

add_executable(ae_sequencer_tests tests/test_sequencer.cpp)
target_link_libraries(ae_sequencer_tests PRIVATE ae_engine)

add_executable(ae_pitch_tests tests/test_pitch.cpp)
target_link_libraries(ae_pitch_tests PRIVATE ae_engine)

# Tools that need audio decoding and a real device (miniaudio is vendored).
add_executable(ae_player
  tools/player.cpp
  tools/miniaudio_impl.cpp
)
target_include_directories(ae_player PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/third_party)
target_link_libraries(ae_player PRIVATE ae_engine)
if(APPLE)
  target_link_libraries(ae_player PRIVATE "-framework CoreAudio" "-framework AudioToolbox" "-framework CoreFoundation")
endif()
if(UNIX AND NOT APPLE)
  target_link_libraries(ae_player PRIVATE pthread m dl)
endif()
endif()  # NOT ANDROID
