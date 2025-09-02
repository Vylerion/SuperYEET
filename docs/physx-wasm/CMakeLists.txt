cmake_minimum_required(VERSION 3.10)
project(PhysXWasmWrapper)

# --- Emscripten Settings ---
set(CMAKE_CXX_STANDARD 14)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find the PhysX SDK, passed via environment variable
if(NOT DEFINED ENV{PHYSX_SDK_DIR})
    message(FATAL_ERROR "PHYSX_SDK_DIR environment variable is not set. Please set it to the root of the PhysX SDK.")
endif()
set(PHYSX_SDK_DIR "$ENV{PHYSX_SDK_DIR}")
message(STATUS "Using PhysX SDK from: ${PHYSX_SDK_DIR}")

# --- Include Directories ---
include_directories(
    "${PHYSX_SDK_DIR}/physx/include"
    "${PHYSX_SDK_DIR}/pxshared/include"
)

# --- Library Directories ---
link_directories("${PHYSX_SDK_DIR}/physx/bin/emscripten-wasm/Release")

# --- Source Files ---
add_executable(physx-wasm src/main.cpp)

# --- Emscripten Linker Flags ---
# -s MODULARIZE=1: Creates a module that can be instantiated.
# -s EXPORT_NAME="'createPhysXModule'": The name of the factory function.
# -s ALLOW_MEMORY_GROWTH=1: Allows the heap to grow if needed.
# -s WASM=1: Output WebAssembly.
# --bind: Use embind for C++/JS interop.
set(EM_FLAGS "-s MODULARIZE=1 -s EXPORT_NAME=\"'createPhysXModule'\" --bind -s ALLOW_MEMORY_GROWTH=1 -o physx-wasm.js")
set_target_properties(physx-wasm PROPERTIES SUFFIX ".js")
set_target_properties(physx-wasm PROPERTIES LINK_FLAGS "${EM_FLAGS}")

# --- Link Libraries ---
# Note: The order is important.
target_link_libraries(physx-wasm
    PhysX_static_64
    PhysXCommon_static_64
    PhysXFoundation_static_64
    PhysXExtensions_static_64
    PhysXPvdSDK_static_64
)

# --- Installation ---
# Configure install step to copy output to a 'dist' folder
install(TARGETS physx-wasm DESTINATION .)
set(CMAKE_INSTALL_PREFIX "${CMAKE_BINARY_DIR}/dist")
