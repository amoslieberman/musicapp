cmake_minimum_required(VERSION 3.22.1)
project(audio_sequencer_app)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Audio engine library (built from parent CMakeLists)
add_subdirectory(
    ../../audio_engine
    audio_engine
)

# JNI wrapper for Kotlin integration
add_library(audio_sequencer_jni SHARED
    src/main/cpp/sequencer_jni.cpp
)

target_link_libraries(audio_sequencer_jni
    audio_sequencer_shared
)

target_include_directories(audio_sequencer_jni PRIVATE
    ../../audio_engine/include
)
