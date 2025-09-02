#!/bin/bash
set -e

# Check if PHYSX_SDK_DIR is set
if [ -z "$PHYSX_SDK_DIR" ]; then
  echo "Error: PHYSX_SDK_DIR environment variable is not set."
  echo "Usage: PHYSX_SDK_DIR=/path/to/physx ./build.sh"
  exit 1
fi

# Check if emcmake is in PATH
if ! command -v emcmake &> /dev/null
then
    echo "Error: emcmake could not be found. Is the Emscripten SDK environment activated?"
    exit 1
fi

echo "Configuring project with CMake..."
rm -rf build
emcmake cmake -B build

echo "Building project with make..."
emmake make -C build -j$(nproc)

echo "Installing artifacts to build/dist..."
emmake make -C build install

echo "Build complete! Artifacts are in build/dist/"
echo "Copy physx-wasm.js and physx-wasm.wasm to your project's public/physx directory."

# Create the public/physx dir and copy files if this script is run from project root/docs/physx-wasm
if [ -d "../../public" ]; then
    echo "Detected 'public' directory. Creating 'public/physx' and copying files..."
    mkdir -p ../../public/physx
    cp build/dist/physx-wasm.js ../../public/physx/
    cp build/dist/physx-wasm.wasm ../../public/physx/
    echo "Files copied successfully."
else
    echo "Could not find 'public' directory at ../../public."
fi
