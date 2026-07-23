# Architecture

## Processes

- `src/main.cjs` owns the Electron window, tray, native menu, desktop bounds, and window movement.
- `src/preload.cjs` exposes a narrow IPC bridge through `contextBridge`.
- `src/renderer/app.mjs` renders sprite cells to Canvas and maps mouse gestures to animation states.
- `src/idle-controller.mjs` is a platform-independent inactivity state machine with injected timers and randomness.

## Assets

- `spritesheet.webp` is the validated Codex v2 atlas: 8 columns, 11 rows, 192x208 cells.
- `activities.webp` is the standalone lifestyle atlas: 8 columns, 5 rows, 192x208 cells.
- `activity-manifest.json` describes lifestyle row indexes, frame rates, and durations.

The lifestyle atlas remains separate so Codex compatibility is not coupled to standalone application features.

## Security

- Renderer Node integration is disabled.
- Context isolation is enabled.
- The preload bridge exposes only movement, menu, state reporting, and command subscription.
- The renderer uses a restrictive Content Security Policy.
