cmake_minimum_required(VERSION 3.22.1)
project(vocal_training_app)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Fetch Oboe from GitHub
include(FetchContent)
FetchContent_Declare(oboe
    URL https://github.com/google/oboe/archive/refs/tags/1.8.1.tar.gz
)
FetchContent_MakeAvailable(oboe)

# Create the audio sequencer library
add_library(audio_sequencer SHARED
    audio_sequencer.cpp
    jni_bridge.cpp
)

# Link Oboe
target_link_libraries(audio_sequencer
    oboe
    OpenSLES
    android
    log
)

# Include Oboe headers
target_include_directories(audio_sequencer PRIVATE
    ${oboe_SOURCE_DIR}/include
)
