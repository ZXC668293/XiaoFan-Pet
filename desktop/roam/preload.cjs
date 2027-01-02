const { contextBridge, ipcRenderer, webUtils } = require('electron')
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
  dropAudio: (files) => {
    const paths = []
    for (const f of files || []) {
      const p = webUtils?.getPathForFile ? webUtils.getPathForFile(f) : f?.path
      if (typeof p === 'string' && p) paths.push(p)
    }
    if (paths.length) ipcRenderer.send('drop-audio', paths)
  },
  receive: (f) => ipcRenderer.on('roam', (_, key, arg) => f(key, arg)),
})
