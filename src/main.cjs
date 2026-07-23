const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const ICON_PATH = path.join(ROOT, "assets", "pet", "icon.png");
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");
const WINDOW_WIDTH = 300;
const WINDOW_HEIGHT = 300;
const isSmokeTest = process.argv.includes("--smoke-test");
const isAutoSmokeTest = process.argv.includes("--smoke-auto-test");
const isDragSmokeTest = process.argv.includes("--smoke-drag-test");
const isTestMode = isSmokeTest || isAutoSmokeTest || isDragSmokeTest;

let petWindow = null;
let tray = null;
let quitting = false;
let autoActivities = true;
let currentState = "idle";
let dragSession = null;

const labels = {
  idle: "Idle",
  waving: "Wave",
  jumping: "Jump",
  nap: "Nap",
  doze: "Doze",
  tv: "Watch TV",
  feast: "Big Meal",
  nails: "Manicure"
};

function sendCommand(command) {
  if (!petWindow || petWindow.isDestroyed()) return;
  petWindow.webContents.send("pet:command", command);
}

function activityItems() {
  return ["nap", "doze", "tv", "feast", "nails"].map((state) => ({
    label: labels[state],
    click: () => sendCommand({ type: "play", state })
  }));
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: `Current: ${labels[currentState] || currentState}`, enabled: false },
    { type: "separator" },
    { label: "Wave", click: () => sendCommand({ type: "play", state: "waving" }) },
    { label: "Jump", click: () => sendCommand({ type: "play", state: "jumping" }) },
    { label: "Random activity now", click: () => sendCommand({ type: "random-now" }) },
    { label: "Lifestyle activities", submenu: activityItems() },
    { type: "separator" },
    {
      label: "Random after 10 seconds",
      type: "checkbox",
      checked: autoActivities,
      click: (item) => {
        autoActivities = item.checked;
        sendCommand({ type: "set-auto", enabled: autoActivities });
        if (tray) tray.setContextMenu(buildMenu());
      }
    },
    { label: "Return to idle", click: () => sendCommand({ type: "play", state: "idle" }) },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        quitting = true;
        app.quit();
      }
    }
  ]);
}

function initialPosition() {
  const workArea = screen.getPrimaryDisplay().workArea;
  return {
    x: workArea.x + workArea.width - WINDOW_WIDTH - 24,
    y: workArea.y + workArea.height - WINDOW_HEIGHT - 16
  };
}

function rendererDiagnostics() {
  return petWindow.webContents.executeJavaScript(`({
    readyState: document.readyState,
    status: document.querySelector('#status')?.textContent,
    debug: window.petDebug,
    canvasPixels: (() => {
      const canvas = document.querySelector('#pet');
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let visible = 0;
      for (let index = 3; index < data.length; index += 4) if (data[index] > 0) visible += 1;
      return visible;
    })()
  })`);
}

async function waitForRendererReady() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const ready = await petWindow.webContents.executeJavaScript("Boolean(window.petDebug?.ready)");
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Renderer did not become ready for smoke testing");
}

async function runDragSmokeTest() {
  await waitForRendererReady();
  sendCommand({ type: "play", state: "running-right", temporary: false });
  await new Promise((resolve) => setTimeout(resolve, 300));
  const [startX, startY] = petWindow.getPosition();
  const samples = [];
  let midMotionImage = null;

  for (let step = 1; step <= 18; step += 1) {
    petWindow.setPosition(startX - step * 3, startY, false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    const diagnostics = await rendererDiagnostics();
    samples.push(diagnostics.canvasPixels);
    if (step === 9) midMotionImage = await petWindow.capturePage();
  }

  const smokeOutputDir = process.env.PET_SMOKE_OUTPUT || path.join(ROOT, "qa");
  fs.mkdirSync(smokeOutputDir, { recursive: true });
  const output = path.join(smokeOutputDir, "runtime-drag-smoke.png");
  fs.writeFileSync(output, midMotionImage.toPNG());
  console.log(`Drag smoke diagnostics: ${JSON.stringify({ minCanvasPixels: Math.min(...samples), samples })}`);
  console.log(`Smoke screenshot: ${output}`);
  quitting = true;
  app.quit();
}

function createWindow() {
  const position = initialPosition();
  petWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: position.x,
    y: position.y,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: process.argv.includes("--dev"),
      backgroundThrottling: false
    }
  });

  petWindow.setAlwaysOnTop(true, "floating");
  petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  petWindow.webContents.on("did-fail-load", (_event, code, description) => {
    console.error(`Renderer failed to load (${code}): ${description}`);
  });
  petWindow.webContents.on("console-message", (event) => {
    const message = event.message;
    if (isTestMode || String(message).includes("Error")) console.log(`Renderer: ${message}`);
  });
  petWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  petWindow.once("ready-to-show", () => petWindow.showInactive());
  petWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      petWindow.hide();
    }
  });

  if (isTestMode) {
    petWindow.webContents.once("did-finish-load", () => {
      if (isDragSmokeTest) {
        void runDragSmokeTest();
        return;
      }
      if (isSmokeTest) sendCommand({ type: "play", state: "nails" });
      setTimeout(async () => {
        const diagnostics = await rendererDiagnostics();
        console.log(`Smoke diagnostics: ${JSON.stringify(diagnostics)}`);
        const image = await petWindow.capturePage();
        const smokeOutputDir = process.env.PET_SMOKE_OUTPUT || path.join(ROOT, "qa");
        fs.mkdirSync(smokeOutputDir, { recursive: true });
        const output = path.join(
          smokeOutputDir,
          isAutoSmokeTest ? "runtime-auto-smoke.png" : "runtime-smoke.png"
        );
        fs.writeFileSync(output, image.toPNG());
        console.log(`Smoke screenshot: ${output}`);
        quitting = true;
        app.quit();
      }, isAutoSmokeTest ? 11500 : 1600);
    });
  }
}

function createTray() {
  const icon = nativeImage.createFromPath(ICON_PATH).resize({ width: 32, height: 32 });
  tray = new Tray(icon);
  tray.setToolTip("Hoodie Girl Ultimate");
  tray.setContextMenu(buildMenu());
  tray.on("click", () => {
    if (!petWindow) return;
    if (petWindow.isVisible()) petWindow.hide();
    else petWindow.showInactive();
  });
}

ipcMain.on("pet:drag-start", (_event, payload) => {
  if (!petWindow || petWindow.isDestroyed()) return;
  if (!Number.isFinite(payload.screenX) || !Number.isFinite(payload.screenY)) return;
  const [windowX, windowY] = petWindow.getPosition();
  dragSession = {
    pointerX: payload.screenX,
    pointerY: payload.screenY,
    windowX,
    windowY
  };
});

ipcMain.on("pet:drag-move", (_event, payload) => {
  if (!petWindow || petWindow.isDestroyed() || !dragSession) return;
  if (!Number.isFinite(payload.screenX) || !Number.isFinite(payload.screenY)) return;
  const targetX = dragSession.windowX + Math.round(payload.screenX - dragSession.pointerX);
  const targetY = dragSession.windowY + Math.round(payload.screenY - dragSession.pointerY);
  const bounds = screen.getDisplayNearestPoint({ x: targetX, y: targetY }).workArea;
  const nextX = Math.max(bounds.x, Math.min(bounds.x + bounds.width - WINDOW_WIDTH, targetX));
  const nextY = Math.max(bounds.y, Math.min(bounds.y + bounds.height - WINDOW_HEIGHT, targetY));
  petWindow.setPosition(nextX, nextY, false);
});

ipcMain.on("pet:drag-end", () => {
  dragSession = null;
});

ipcMain.on("pet:show-menu", () => buildMenu().popup({ window: petWindow }));
ipcMain.on("pet:current-state", (_event, state) => {
  if (currentState === state) return;
  currentState = state;
  if (tray) tray.setContextMenu(buildMenu());
});

app.whenReady().then(() => {
  createWindow();
  if (!isTestMode) createTray();
});

app.on("window-all-closed", () => {});
app.on("before-quit", () => {
  quitting = true;
});
