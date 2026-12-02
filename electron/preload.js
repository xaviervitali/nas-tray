const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('synoAPI', {

  // ─── API Synology (URL construite depuis les settings) ──────────────────
  fetch: async (params) => {
    const cfg = await ipcRenderer.invoke('get-settings')
    const base = `${cfg.nasProtocol}://${cfg.nasHost}:${cfg.nasPort}/webapi`
    return ipcRenderer.invoke('syno-fetch', { url: `${base}/entry.cgi?${params}` })
  },

  login: async (username, password) => {
    const cfg  = await ipcRenderer.invoke('get-settings')
    const base = `${cfg.nasProtocol}://${cfg.nasHost}:${cfg.nasPort}/webapi`
    const body = new URLSearchParams({
      api:     'SYNO.API.Auth',
      version: '3',
      method:  'login',
      account: username,
      passwd:  password,
      session: 'DashboardTray',
      format:  'sid',
    }).toString()
    return ipcRenderer.invoke('syno-login', { url: `${base}/auth.cgi`, body })
  },

  // ─── Persistance SID ────────────────────────────────────────────────────
  getSid:    ()    => ipcRenderer.invoke('store-get', 'sid'),
  setSid:    (sid) => ipcRenderer.invoke('store-set', 'sid', sid),
  deleteSid: ()    => ipcRenderer.invoke('store-delete', 'sid'),

  // ─── Settings ───────────────────────────────────────────────────────────
  getSettings:  ()         => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

  // ─── Actions fenêtre ────────────────────────────────────────────────────
  openDashboard: () => ipcRenderer.invoke('open-dashboard'),
  hide:          () => ipcRenderer.invoke('window-hide'),
})
