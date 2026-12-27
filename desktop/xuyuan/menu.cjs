const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("appMenu", {
  getData: () => ipcRenderer.invoke("app-menu-data"),
  select: (id) => ipcRenderer.send("app-menu-select", id),
  close: () => ipcRenderer.send("app-menu-close"),
  onUpdate: (callback) => {
    if (typeof callback !== "function") return;
    ipcRenderer.on("app-menu-update", (_, data) => callback(data));
  }
});
