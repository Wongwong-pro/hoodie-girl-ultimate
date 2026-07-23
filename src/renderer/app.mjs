import {
  ALL_STATES,
  LIFESTYLE_STATES,
  RUNTIME_CELL_HEIGHT,
  RUNTIME_CELL_WIDTH
} from "../animation-config.mjs";
import { IdleActivityController } from "../idle-controller.mjs";

const canvas = document.querySelector("#pet");
const context = canvas.getContext("2d", { alpha: true });
const stage = document.querySelector("#stage");
const status = document.querySelector("#status");

const atlasUrls = {
  codex: new URL("../../assets/pet/spritesheet-hd.webp", import.meta.url).href,
  activities: new URL("../../assets/pet/activities-hd.webp", import.meta.url).href
};

context.imageSmoothingEnabled = true;
context.imageSmoothingQuality = "high";

window.petDebug = {
  atlasUrls,
  loaded: [],
  ready: false,
  error: null,
  renderCount: 0
};

const atlases = {};
let currentState = "idle";
let stateStartedAt = performance.now();
let returnTimer = null;
let dragging = false;
let pointerStart = null;
let lastPointer = null;
let suppressClick = false;
let singleClickTimer = null;
let pendingDragPoint = null;
let dragMoveRequest = null;

const activityLabels = {
  nap: "Nap",
  doze: "Doze",
  tv: "Watch TV",
  feast: "Big Meal",
  nails: "Manicure"
};

function loadImage(name, url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      window.petDebug.loaded.push({ name, width: image.naturalWidth, height: image.naturalHeight });
      resolve(image);
    };
    image.onerror = () => reject(new Error(`Unable to load ${url}`));
    image.src = url;
  });
}

function setState(name, { temporary = false, resetIdle = true, restart = true } = {}) {
  if (!ALL_STATES[name]) return;
  if (!restart && currentState === name) return;
  if (returnTimer) {
    clearTimeout(returnTimer);
    returnTimer = null;
  }
  currentState = name;
  stateStartedAt = performance.now();
  status.textContent = activityLabels[name] || name;
  window.petAPI.setCurrentState(name);

  const definition = ALL_STATES[name];
  if (temporary || !definition.loop) {
    const duration = definition.durationMs || Math.ceil((definition.frames / definition.fps) * 1000);
    returnTimer = setTimeout(() => setState("idle", { resetIdle: false }), duration);
  }
  if (resetIdle && LIFESTYLE_STATES[name]) {
    idleController.schedule(definition.durationMs + idleController.inactivityMs);
  } else if (resetIdle) {
    idleController.touch();
  }
}

function chooseRandomActivity() {
  idleController.trigger();
}

function flushDragMove() {
  dragMoveRequest = null;
  if (!pendingDragPoint) return;
  const point = pendingDragPoint;
  pendingDragPoint = null;
  window.petAPI.updateDrag(point.x, point.y);
}

function queueDragMove(x, y) {
  pendingDragPoint = { x, y };
  if (dragMoveRequest === null) dragMoveRequest = requestAnimationFrame(flushDragMove);
}

const activities = Object.entries(LIFESTYLE_STATES).map(([name, definition]) => ({
  name,
  durationMs: definition.durationMs
}));

const idleController = new IdleActivityController({
  inactivityMs: 10000,
  activities,
  onActivity: (activity) => setState(activity.name, { temporary: true, resetIdle: false })
});

function render(now) {
  window.petDebug.renderCount += 1;
  const definition = ALL_STATES[currentState] || ALL_STATES.idle;
  const image = atlases[definition.atlas];
  if (image) {
    const elapsedSeconds = (now - stateStartedAt) / 1000;
    const rawFrame = Math.floor(elapsedSeconds * definition.fps);
    const frame = definition.loop
      ? rawFrame % definition.frames
      : Math.min(definition.frames - 1, rawFrame);
    context.clearRect(0, 0, RUNTIME_CELL_WIDTH, RUNTIME_CELL_HEIGHT);
    context.drawImage(
      image,
      frame * RUNTIME_CELL_WIDTH,
      definition.row * RUNTIME_CELL_HEIGHT,
      RUNTIME_CELL_WIDTH,
      RUNTIME_CELL_HEIGHT,
      0,
      0,
      RUNTIME_CELL_WIDTH,
      RUNTIME_CELL_HEIGHT
    );
  }
  requestAnimationFrame(render);
}

function noteInteraction() {
  idleController.touch();
  if (LIFESTYLE_STATES[currentState]) setState("idle", { resetIdle: false });
}

stage.addEventListener("pointerenter", noteInteraction);
stage.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  noteInteraction();
  stage.setPointerCapture(event.pointerId);
  pointerStart = { x: event.screenX, y: event.screenY };
  lastPointer = { ...pointerStart };
  window.petAPI.beginDrag(event.screenX, event.screenY);
  dragging = false;
  suppressClick = false;
});

stage.addEventListener("pointermove", (event) => {
  if (!pointerStart || !lastPointer) return;
  const totalDistance = Math.hypot(event.screenX - pointerStart.x, event.screenY - pointerStart.y);
  if (!dragging && totalDistance >= 5) {
    dragging = true;
    suppressClick = true;
    stage.classList.add("dragging");
  }
  if (!dragging) return;
  idleController.touch();
  const deltaX = event.screenX - lastPointer.x;
  if (event.screenX !== lastPointer.x || event.screenY !== lastPointer.y) {
    queueDragMove(event.screenX, event.screenY);
    if (deltaX !== 0) {
      setState(deltaX < 0 ? "running-left" : "running-right", {
        resetIdle: false,
        restart: false
      });
    }
  }
  lastPointer = { x: event.screenX, y: event.screenY };
});

function finishPointer(event) {
  if (!pointerStart) return;
  if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  if (dragMoveRequest !== null) {
    cancelAnimationFrame(dragMoveRequest);
    dragMoveRequest = null;
  }
  flushDragMove();
  window.petAPI.endDrag();
  pointerStart = null;
  lastPointer = null;
  if (dragging) {
    dragging = false;
    stage.classList.remove("dragging");
    setState("idle", { resetIdle: true });
  }
}

stage.addEventListener("pointerup", finishPointer);
stage.addEventListener("pointercancel", finishPointer);

stage.addEventListener("click", () => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  clearTimeout(singleClickTimer);
  singleClickTimer = setTimeout(() => setState("waving", { temporary: true }), 220);
});

stage.addEventListener("dblclick", () => {
  clearTimeout(singleClickTimer);
  setState("jumping", { temporary: true });
});

stage.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  noteInteraction();
  window.petAPI.showContextMenu();
});

window.petAPI.onCommand((command) => {
  if (command.type === "play") {
    setState(command.state, {
      temporary: command.temporary ?? command.state !== "idle"
    });
  }
  if (command.type === "random-now") chooseRandomActivity();
  if (command.type === "set-auto") idleController.setEnabled(command.enabled);
});

Promise.all([
  loadImage("codex", atlasUrls.codex),
  loadImage("activities", atlasUrls.activities)
])
  .then(([codex, activitiesImage]) => {
    atlases.codex = codex;
    atlases.activities = activitiesImage;
    window.petDebug.ready = true;
    idleController.start();
    requestAnimationFrame(render);
  })
  .catch((error) => {
    window.petDebug.error = error.message;
    status.textContent = error.message;
    console.error(error);
  });
