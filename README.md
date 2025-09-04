# ModelPhys

ModelPhys is a web-based 3D model inspector and physics prototyping tool. It allows users to load `.glb` models, inspect their mesh parts, and apply physics simulations using either Ammo.js or a custom-built PhysX WASM module.

## How to Use

1.  **Start the app:** Follow the "Running Locally" guide below.
2.  **Load a model:** Use the **"Choose File"** button in the left-hand panel to select a `.glb` file from your computer.
3.  **Inspect:** Use your mouse to orbit, pan, and zoom around the model. Hover over parts to highlight them and click to see their information in the "Part Information" card.
4.  **Drive:** If you load a vehicle model with correctly named parts (see "Model Preparation" below), you can drive it using **W, A, S, D** and the **Spacebar** for the handbrake.
5.  **Simulate:** Use the controls in the right-hand panel to adjust physics parameters like mass, engine power, and tire grip in real-time.

## Core Features

-   **GLB Model Loading**: Load and view `.glb` files from your local machine.
-   **Interactive Viewport**: Orbit, pan, and zoom around your model.
-   **Mesh Part Interaction**:
    -   Hover over parts to highlight them.
    -   Click on parts to view their name and basic properties.
-   **Physics Simulation**:
    -   Automatic detection of named parts (e.g., `wheel`, `door`, `soft_*`).
    -   Rigid body physics applied to standard parts.
    -   Soft body physics simulation for parts prefixed with `soft_*`.
-   **Live Controls**: Adjust physics parameters like mass, power, and stiffness in real-time.
-   **Dual Physics Engines**: Supports both Ammo.js (as a fallback) and a high-performance NVIDIA PhysX WASM module.

## Model Preparation

To get the most out of ModelPhys, your `.glb` models should follow a few naming conventions for their internal meshes. The application uses these names to automatically apply the correct physics properties.

### Vehicle Physics (Ammo.js Only)

For the vehicle simulation to work, the application needs to identify the main body, wheels, and engine. Name your meshes accordingly within your 3D modeling software before exporting to `.glb`.

-   **Chassis**: The main body of the vehicle should contain `chassis` or `body` in its name (e.g., `car_chassis`, `truck_body`). The first mesh found with this name will be treated as the main vehicle body.
-   **Wheels**: Any mesh with `wheel` in its name will be treated as a wheel (e.g., `wheel_front_left`, `rear_wheel_right`). The application will automatically detect their positions relative to the chassis and set up the suspension and drive system.
-   **Engine**: A part named with `engine` (e.g., `car_engine`) will be monitored for damage. If it is displaced from its starting position due to a collision, the vehicle will be immobilized.
-   **Brake Calipers (Visual Only)**: To have brake calipers that move correctly with the suspension, name them according to their position. They do not have physics bodies but are positioned visually.
    -   Front Calipers: Name them `caliper_front_left` and `caliper_front_right`. These will turn with the front wheels.
    -   Rear Calipers: Name them `caliper_rear_left` and `caliper_rear_right`. These will not turn.

### Detachable & Breakable Parts (Ammo.js Only)

You can define parts that will break off the vehicle when they sustain a large enough impact. These are attached with constraints that have a breaking threshold.

-   **Detachable Parts**: Meshes with names containing `door`, `bumper`, or `hood` will be attached to the chassis and can break off. (e.g., `door_left`, `front_bumper`).
-   **Breakable Glass**: Meshes with `glass` in their name (e.g., `windshield_glass`) are treated similarly but have a lower breaking threshold, making them more fragile.

### Other Physics Types

-   **Soft Bodies (Ammo.js only)**: To create a soft body (a deformable object), prefix the mesh name with `soft_`. For example, a mesh named `soft_cushion` will be simulated as a soft body that responds to the "Soft Body Hardness" slider.
-   **Rigid Bodies**: Any other mesh in your model that isn't part of a vehicle or a soft body will be treated as a standard rigid body. It will collide with other objects and fall according to gravity.

## Running Locally

To run the application on your local machine, follow these steps.

### 1. Prerequisites

-   [Node.js](https://nodejs.org/) (version 18 or later recommended)
-   [npm](https://www.npmjs.com/) (usually included with Node.js)

### 2. Installation

Clone the repository and install the required dependencies:

```bash
git clone <repository-url>
cd modelphys
npm install
```

### 3. Provide Physics Libraries

This project uses WASM-based physics engines which need to be available in the `public` directory.

#### Ammo.js (Required)

The Ammo.js library files are required for the application to function. This repository includes the necessary `ammo.wasm.js` file, but you must provide the `ammo.wasm.wasm` binary yourself due to its size.

1.  **Download the WASM Binary**:
    *   **Click this direct link to download the file**: [ammo.wasm.wasm](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/libs/ammo.js/ammo.wasm.wasm)
    *   Your browser will download the `ammo.wasm.wasm` file.

2.  **Move the File**:
    *   Make sure the `public/ammo` directory exists in your project.
    *   Move the downloaded `ammo.wasm.wasm` file into the `public/ammo` directory.

The application will not work without this file. Once it's in the correct place, the physics engine will load correctly.

#### PhysX (Optional)

To enable the PhysX engine, you must compile it to WebAssembly yourself. Detailed instructions, source code wrappers, and build scripts are provided in the `docs/physx-wasm` directory.

-   See `docs/physx-wasm/README.md` for the full guide.

Once built, copy the output files (`physx-wasm.js` and `physx-wasm.wasm`) to a `public/physx` directory.

### 4. Run the Development Server

Start the Next.js development server:

```bash
npm run dev
```

The application will be available at [http://localhost:9002](http://localhost:9002).

## Acceptance Tests

1.  **App Loads**: The application loads with three main panels: Info, Viewer, and Controls.
2.  **File Picker**: Clicking "Choose File" opens a file dialog.
3.  **Model Loading**: Selecting a valid `.glb` file loads the model into the 3D viewer.
4.  **Hover Highlight**: Moving the mouse over a mesh part in the viewer highlights it with an orange glow.
5.  **Click Info**: Clicking a highlighted part displays its name and properties in the "Part Information" card.
6.  **Physics Initialization**: A ground plane is visible, and the loaded model falls onto it.
7.  **Controls Update**: Moving the "Mass" slider affects how the object behaves in the simulation (e.g., a higher mass makes it harder to push).
8.  **PhysX Fallback**: If PhysX is not built and provided in `public/physx`, the engine switch is hidden, and the app runs on Ammo.js.
9.  **(Optional) PhysX Toggle**: If PhysX is available, a toggle switch appears in the Controls panel, allowing the user to switch between Ammo.js and PhysX.
# SuperYEET
