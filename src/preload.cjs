const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("petAPI", {
  moveBy: (deltaX, deltaY) => ipcRenderer.send("pet:move-by", { deltaX, deltaY }),
  showContextMenu: () => ipcRenderer.send("pet:show-menu"),
  setCurrentState: (state) => ipcRenderer.send("pet:current-state", state),
  onCommand: (listener) => {
    const wrapped = (_event, command) => listener(command);
    ipcRenderer.on("pet:command", wrapped);
    return () => ipcRenderer.removeListener("pet:command", wrapped);
  }
});
