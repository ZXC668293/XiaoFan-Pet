const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('chatApi', {
  getConfig: () => ipcRenderer.invoke('chat-get-config'),
  saveConfig: (cfg) => ipcRenderer.invoke('chat-save-config', cfg),
  sendMessage: (text) => ipcRenderer.invoke('chat-send', text),
  clearHistory: () => ipcRenderer.invoke('chat-clear'),
  openLoreDir: () => ipcRenderer.invoke('chat-open-lore'),
  hide: () => ipcRenderer.send('chat-hide'),
  onUpdate: (fn) => {
    ipcRenderer.on('chat-update', (_, payload) => fn(payload))
  },
})
