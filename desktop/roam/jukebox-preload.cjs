const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('jukeboxApi', {
  ready: () => ipcRenderer.send('jukebox-ready'),
  state: (s) => ipcRenderer.send('jukebox-state', s),
  beat: (strength) => ipcRenderer.send('jukebox-beat', strength),
  swayState: (active) => ipcRenderer.send('sway-state', !!active),
  swayError: (msg) => ipcRenderer.send('sway-error', String(msg || '')),
  hide: () => ipcRenderer.send('jukebox-hide'),
  receive: (f) => ipcRenderer.on('jukebox', (_, key, arg) => f(key, arg)),
})
