const { contextBridge, ipcRenderer, webUtils } = require('electron')
contextBridge.exposeInMainWorld('jukeboxApi', {
  ready: () => ipcRenderer.send('jukebox-ready'),
  state: (s) => ipcRenderer.send('jukebox-state', s),
  beat: (strength) => ipcRenderer.send('jukebox-beat', strength),
  swayState: (active) => ipcRenderer.send('sway-state', !!active),
  swayError: (msg) => ipcRenderer.send('sway-error', String(msg || '')),
  hide: () => ipcRenderer.send('jukebox-hide'),
  dropAudio: (files) => {
    const paths = []
    for (const f of files || []) {
      const p = webUtils?.getPathForFile ? webUtils.getPathForFile(f) : f?.path
      if (typeof p === 'string' && p) paths.push(p)
    }
    if (paths.length) ipcRenderer.send('drop-audio', paths)
  },
  receive: (f) => ipcRenderer.on('jukebox', (_, key, arg) => f(key, arg)),
})
