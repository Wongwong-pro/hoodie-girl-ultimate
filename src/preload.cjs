const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("petAPI", {
  beginDrag: (screenX, screenY) => ipcRenderer.send("pet:drag-start", { screenX, screenY }),
  updateDrag: (screenX, screenY) => ipcRenderer.send("pet:drag-move", { screenX, screenY }),
  endDrag: () => ipcRenderer.send("pet:drag-end"),
  showContextMenu: () => ipcRenderer.send("pet:show-menu"),
  setCurrentState: (state) => ipcRenderer.send("pet:current-state", state),
  onCommand: (listener) => {
    const wrapped = (_event, command) => listener(command);
    ipcRenderer.on("pet:command", wrapped);
    return () => ipcRenderer.removeListener("pet:command", wrapped);
  }
});
