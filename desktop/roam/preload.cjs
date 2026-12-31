const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('roam', {
  init: () => ipcRenderer.send('init'),
  ready: () => ipcRenderer.send('ready'),
  status: (s) => ipcRenderer.send('status', s),
  place: (p) => ipcRenderer.send('place', p),
  hit: (v) => ipcRenderer.send('hit', v),
  pick: () => ipcRenderer.send('pick'),
  invite: () => ipcRenderer.send('invite'),
  menu: () => ipcRenderer.send('menu'),
  farewellDone: () => ipcRenderer.send('farewell-done'),
  drinkClink: () => ipcRenderer.send('drink-clink'),
  voiceActive: (v) => ipcRenderer.send('voice-active', !!v),
  receive: (f) => ipcRenderer.on('roam', (_, key, arg) => f(key, arg)),
})
