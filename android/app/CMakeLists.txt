cmake_minimum_required(VERSION 3.22.1)
project(musicapp_native)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Pure audio engine (no platform code).
add_subdirectory(${CMAKE_CURRENT_SOURCE_DIR}/../../audio_engine_v2 ae_engine)

# Oboe: Google's low-latency Android audio library.
include(FetchContent)
FetchContent_Declare(oboe
  URL https://github.com/google/oboe/archive/refs/tags/1.8.1.zip
)
set(OBOE_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(OBOE_BUILD_APPS OFF CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(oboe)

# JNI bridge: Kotlin <-> engine, with an Oboe output stream.
add_library(ae_jni SHARED src/main/cpp/ae_jni.cpp src/main/cpp/voice_capture.cpp)
target_link_libraries(ae_jni PRIVATE ae_engine oboe log)
