export const CELL_WIDTH = 192;
export const CELL_HEIGHT = 208;
export const RUNTIME_SCALE = 2;
export const RUNTIME_CELL_WIDTH = CELL_WIDTH * RUNTIME_SCALE;
export const RUNTIME_CELL_HEIGHT = CELL_HEIGHT * RUNTIME_SCALE;

export const STANDARD_STATES = Object.freeze({
  idle: { atlas: "codex", row: 0, frames: 6, fps: 4, loop: true },
  "running-right": { atlas: "codex", row: 1, frames: 8, fps: 10, loop: true },
  "running-left": { atlas: "codex", row: 2, frames: 8, fps: 10, loop: true },
  waving: { atlas: "codex", row: 3, frames: 4, fps: 7, loop: false },
  jumping: { atlas: "codex", row: 4, frames: 5, fps: 8, loop: false },
  failed: { atlas: "codex", row: 5, frames: 8, fps: 7, loop: false },
  waiting: { atlas: "codex", row: 6, frames: 6, fps: 5, loop: true },
  running: { atlas: "codex", row: 7, frames: 6, fps: 7, loop: true },
  review: { atlas: "codex", row: 8, frames: 6, fps: 5, loop: true }
});

export const LIFESTYLE_STATES = Object.freeze({
  nap: { atlas: "activities", row: 0, frames: 8, fps: 5, loop: true, durationMs: 10000 },
  doze: { atlas: "activities", row: 1, frames: 8, fps: 4, loop: true, durationMs: 12000 },
  tv: { atlas: "activities", row: 2, frames: 8, fps: 5, loop: true, durationMs: 14000 },
  feast: { atlas: "activities", row: 3, frames: 8, fps: 5.5, loop: true, durationMs: 12000 },
  nails: { atlas: "activities", row: 4, frames: 8, fps: 5, loop: true, durationMs: 13000 }
});

export const ALL_STATES = Object.freeze({ ...STANDARD_STATES, ...LIFESTYLE_STATES });
