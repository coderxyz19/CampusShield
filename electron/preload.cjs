const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('campusShieldDesktop', {
  isElectron: true,
  platform: process.platform,
  getAppMode: () => ipcRenderer.invoke('get-app-mode'),
  triggerNotification: (data) => ipcRenderer.invoke('desktop-notification', data),
  triggerSirenAlarm: () => ipcRenderer.invoke('trigger-siren'),
  muteSirenAlarm: () => ipcRenderer.invoke('mute-siren'),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close')
});
