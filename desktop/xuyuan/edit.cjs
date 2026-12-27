const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dialogWin", {
  resize: (width, height) => ipcRenderer.send("dialog-resize", { width, height })
});

contextBridge.exposeInMainWorld("edit", {
  load: () => ipcRenderer.invoke("edit-load"),
  save: (data) => ipcRenderer.invoke("edit-save", data),
  fetchModels: (payload) => ipcRenderer.invoke("edit-models", payload),
  test: (payload) => ipcRenderer.invoke("edit-test", payload),
  close: () => ipcRenderer.send("edit-close"),
  onView: (fn) => ipcRenderer.on("edit-set-view", (_, view) => fn(view))
});
