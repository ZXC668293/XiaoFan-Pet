const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('answer', (value) => ipcRenderer.send('answer', value))
