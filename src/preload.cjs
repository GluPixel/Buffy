const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('buffy', Object.freeze({
  getState: () => ipcRenderer.invoke('buffy:get-state'),
  getCustomPets: () => ipcRenderer.invoke('buffy:get-custom-pets'),
  openPetsFolder: () => ipcRenderer.invoke('buffy:open-pets-folder'),
  openFreeBuff: () => ipcRenderer.invoke('buffy:open-freebuff'),
  sendMessage: (text, target, attachments) => ipcRenderer.invoke('buffy:send', { text, target, attachments: Array.isArray(attachments) ? attachments : [] }),
  getPathForFile: (file) => {
    try { return webUtils.getPathForFile(file) } catch { return '' }
  },
  setConfig: (patch) => ipcRenderer.invoke('buffy:set-config', patch),
  addAction: (action) => ipcRenderer.invoke('buffy:add-action', action),
  removeAction: (id) => ipcRenderer.invoke('buffy:remove-action', id),
  openEmailHelp: () => ipcRenderer.invoke('buffy:open-email-help'),
  focusWindow: () => ipcRenderer.send('buffy:focus-window'),
  quitApp: () => ipcRenderer.send('buffy:quit'),
  setIgnoreMouse: (ignore) => ipcRenderer.send('buffy:set-ignore-mouse', ignore === true),
  moveWindow: (x, y) => ipcRenderer.send('buffy:move-window', { x, y }),
  setPetBounds: (box) => ipcRenderer.send('buffy:pet-bounds', box),
  setBubbleState: (open, layout) => ipcRenderer.invoke('buffy:bubble-state', open === true, layout && typeof layout === 'object' ? layout : {}),
  resizeBubble: (width, height) => ipcRenderer.invoke('buffy:resize-bubble', { width, height }),
  getWindowPosition: () => ipcRenderer.invoke('buffy:get-window-position'),
  savePosition: () => ipcRenderer.invoke('buffy:save-position'),
  onOpenBubble: (callback) => {
    const listener = (_event, payload) => callback(payload || {})
    ipcRenderer.on('buffy:open-bubble', listener)
    return () => ipcRenderer.removeListener('buffy:open-bubble', listener)
  },
  onConfig: (callback) => {
    const listener = (_event, config) => callback(config)
    ipcRenderer.on('buffy:config', listener)
    return () => ipcRenderer.removeListener('buffy:config', listener)
  },
  onWorkState: (callback) => {
    const listener = (_event, state) => callback(state || {})
    ipcRenderer.on('buffy:work-state', listener)
    return () => ipcRenderer.removeListener('buffy:work-state', listener)
  },
  onCharacter: (callback) => {
    const listener = (_event, payload) => callback(payload || {})
    ipcRenderer.on('buffy:character', listener)
    return () => ipcRenderer.removeListener('buffy:character', listener)
  },
  onTheme: (callback) => {
    const listener = (_event, payload) => callback(payload || {})
    ipcRenderer.on('buffy:theme', listener)
    return () => ipcRenderer.removeListener('buffy:theme', listener)
  },
  onCustomPets: (callback) => {
    const listener = (_event, payload) => callback(payload || {})
    ipcRenderer.on('buffy:pets', listener)
    return () => ipcRenderer.removeListener('buffy:pets', listener)
  },
  onEdge: (callback) => {
    const listener = (_event, payload) => callback(payload || {})
    ipcRenderer.on('buffy:edge', listener)
    return () => ipcRenderer.removeListener('buffy:edge', listener)
  },
}))
