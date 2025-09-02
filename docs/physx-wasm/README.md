# Building the PhysX WASM Module

This document provides instructions for compiling the NVIDIA PhysX 4.1 SDK to WebAssembly (WASM) for use in the ModelPhys application. This allows for high-performance physics simulations directly in the browser.

## Prerequisites

1.  **Emscripten SDK (emsdk)**: You need the Emscripten toolchain to compile C++ to WASM.
    -   Follow the official installation guide: [https://emscripten.org/docs/getting_started/downloads.html](https://emscripten.org/docs/getting_started/downloads.html)
    -   Make sure the emsdk environment is active in your terminal (`source ./emsdk_env.sh`). This will add `emcc`, `em++`, and `emcmake` to your PATH.

2.  **NVIDIA PhysX 4.1 SDK**: The source code for PhysX is required.
    -   Download the SDK from the official NVIDIA GitHub repository: [https://github.com/NVIDIA-Omniverse/PhysX](https://github.com/NVIDIA-Omniverse/PhysX)
    -   Clone the repository to a location of your choice. This guide will refer to the path as `<PHYSX_SDK_DIR>`.
    -   Example: `git clone --depth 1 -b 4.1 https://github.com/NVIDIA-Omniverse/PhysX.git /path/to/PhysX_SDK`

3.  **CMake**: A cross-platform build system generator. It's usually included with developer tools or can be installed via package managers (e.g., `brew install cmake`, `sudo apt-get install cmake`).

## Build Steps

The build process involves two main stages:
1.  Compiling the PhysX SDK into static libraries for the WASM target.
2.  Compiling our C++ wrapper and linking it against the PhysX libraries to produce the final WASM module.

### 1. Build PhysX Libraries

First, we need to build the PhysX SDK for the `wasm32` platform.

-   Navigate to the `physx` sub-directory within the SDK: `cd <PHYSX_SDK_DIR>/physx`
-   Run the `generate_projects.sh` script with `wasm` as the target. You may need to make it executable first (`chmod +x generate_projects.sh`).

    ```bash
    ./generate_projects.sh wasm
    ```

-   This creates a build directory, e.g., `compiler/emscripten-wasm`. Navigate into it:

    ```bash
    cd compiler/emscripten-wasm
    ```

-   Run `emmake make` to compile the libraries. This may take several minutes.

    ```bash
    emmake make -j$(nproc) # Use multiple cores to speed up
    ```

Once completed, you will find the necessary static libraries (`.a` files) in the `bin` subdirectory.

### 2. Build the ModelPhys Wrapper

Now, we will build the C++ wrapper located in this directory (`docs/physx-wasm`).

-   From the `docs/physx-wasm` directory, run the `build.sh` script. You must provide the path to the PhysX SDK as an environment variable.

    ```bash
    # Make the build script executable
    chmod +x build.sh

    # Run the build
    PHYSX_SDK_DIR=/path/to/PhysX_SDK ./build.sh
    ```

-   This script executes `emcmake` and `emmake` to configure and build the wrapper. It links against the PhysX libraries you built in the previous step.

### 3. Deploy the Artifacts

If the build is successful, a `dist` directory will be created inside `docs/physx-wasm`. It will contain two files:
-   `physx-wasm.js`
-   `physx-wasm.wasm`

To enable PhysX in the application:

1.  Create a `physx` directory inside the project's `public` folder: `mkdir -p ../../public/physx`
2.  Copy the generated files into this new directory:

    ```bash
    cp build/dist/physx-wasm.js ../../public/physx/
    cp build/dist/physx-wasm.wasm ../../public/physx/
    ```

After completing these steps and restarting the development server, the "Physics Engine" switch will appear in the Controls Panel, allowing you to toggle between Ammo.js and PhysX.
