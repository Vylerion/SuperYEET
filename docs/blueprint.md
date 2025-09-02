# **App Name**: ModelPhys

## Core Features:

- GLB Loader: Load user-provided .glb files via file picker.
- Mesh Part Detection: Automatically detect named mesh parts (wheel, door, soft, etc.) based on naming conventions.
- Part Highlighting: Highlight mesh parts on mouse hover.
- Part Info Display: Show part information (name, properties) on click.
- GUI Controls: Expose GUI sliders for mass, power, suspension, and softness parameters for the models.
- Soft Body Physics: Apply soft-body physics to mesh parts marked with a 'soft_*' prefix, using the Ammo.js WASM module.
- PhysX WASM Fallback Tool: Optionally, use PhysX WASM module to apply the same physics. Build instructions for the physx-wasm module will be automatically produced in a fallback folder. If the build succeeds, a tool in the page will choose PhysX when its capabilities are detected, else will silently fallback to Ammo.js physics.  Uses the build instructions located in docs/physx-wasm to configure cmake, emsdk, and emcc build commands and generates a small C++ wrapper to export simulation functionality.

## Style Guidelines:

- Primary color: Slate blue (#778899) for a modern, technical feel.
- Background color: Very light gray (#F0F8FF) for a clean, unobtrusive backdrop.
- Accent color: Light orange (#E9967A) for interactive elements and highlights.
- Body and headline font: 'Inter', a grotesque-style sans-serif, for a modern, machined, objective, neutral look; suitable for headlines or body text
- Code font: 'Source Code Pro' for displaying code snippets.
- Use clear, simple icons for GUI controls and file actions.
- Divide the screen into three sections: file selection/info, 3D viewport, and GUI controls.
- Use subtle animations for highlighting and GUI interactions.