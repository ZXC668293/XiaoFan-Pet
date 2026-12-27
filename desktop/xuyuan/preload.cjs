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
  touch: (action) => ipcRenderer.send('touch', action),
  ambient: (action) => ipcRenderer.send('ambient', action),
  receive: (f) => ipcRenderer.on('roam', (_, key, arg) => f(key, arg)),
})
