const { ipcRenderer } = require('electron')
addEventListener('pointerdown', (e) =>
  ipcRenderer.send('picked', e.button === 0 ? { x: e.clientX, y: e.clientY } : null),
)
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') ipcRenderer.send('picked', null)
})
