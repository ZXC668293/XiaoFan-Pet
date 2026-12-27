const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("chat", {
  load: () => ipcRenderer.invoke("chat-load"),
  send: (text) => ipcRenderer.invoke("chat-send", text),
  retry: () => ipcRenderer.invoke("chat-retry"),
  clear: () => ipcRenderer.invoke("chat-clear"),
  openSettings: (view) => ipcRenderer.send("chat-settings", view),
  close: () => ipcRenderer.send("chat-close"),
  onUpdate: (fn) => ipcRenderer.on("chat-update", (_, data) => fn(data)),
  onProactive: (fn) => ipcRenderer.on("proactive-speech", (_, line) => fn(line))
});
