const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('menuApi', {
  command: (cmd, arg) => ipcRenderer.send('menu-cmd', { cmd, arg }),
  close: () => ipcRenderer.send('menu-close'),
  receive: (f) => ipcRenderer.on('menu-state', (_, data) => f(data)),
})
