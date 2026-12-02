const { app, BrowserWindow, Tray, nativeImage, ipcMain, screen, shell } = require('electron')
const path  = require('path')
const https = require('https')
const http  = require('http')

// --- electron-store (ESM) : on l'importe dynamiquement ---
let store
async function getStore() {
  if (!store) {
    const { default: Store } = await import('electron-store')
    store = new Store()
  }
  return store
}

const isDev = !app.isPackaged

let tray  = null
let win   = null

// ─── Crée la fenêtre popover ─────────────────────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width:           380,
    height:          540,
    show:            false,
    frame:           false,
    resizable:       false,
    movable:         false,
    alwaysOnTop:     true,
    skipTaskbar:     true,
    transparent:     true,
    vibrancy:        'under-window',
    visualEffectState: 'active',
    webPreferences: {
      preload:          path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration:  false,
    },
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // Se cache quand on clique ailleurs
  win.on('blur', () => {
    if (!win.webContents.isDevToolsOpened()) win.hide()
  })
}

// ─── Positionne le popover sous l'icône tray ─────────────────────────────────
function positionWindow(trayBounds) {
  const winBounds    = win.getBounds()
  const { workArea } = screen.getDisplayNearestPoint({ x: trayBounds.x, y: trayBounds.y })

  let x = Math.round(trayBounds.x + trayBounds.width  / 2 - winBounds.width  / 2)
  let y = Math.round(trayBounds.y + trayBounds.height + 4)

  // Garde dans les limites de l'écran
  x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width  - winBounds.width))
  y = Math.max(workArea.y, Math.min(y, workArea.y  + workArea.height - winBounds.height))

  win.setPosition(x, y, false)
}

// ─── Crée le Tray ────────────────────────────────────────────────────────────
function createTray() {
  const iconPath = path.join(__dirname, '../assets/iconTemplate.png')
  const icon     = nativeImage.createFromPath(iconPath)
  tray = new Tray(icon.resize({ width: 18, height: 18 }))
  tray.setToolTip('NAS Dashboard')

  tray.on('click', (_, bounds) => {
    if (win.isVisible()) {
      win.hide()
    } else {
      positionWindow(bounds)
      win.show()
      win.focus()
    }
  })
}

// ─── Appel HTTP vers le NAS (bypassé CORS / SSL) ─────────────────────────────
function nasRequest(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    const url    = new URL(urlStr)
    const isHttps = url.protocol === 'https:'
    const lib    = isHttps ? https : http
    const reqOptions = {
      hostname:         url.hostname,
      port:             url.port || (isHttps ? 443 : 80),
      path:             url.pathname + url.search,
      method:           options.method || 'GET',
      rejectUnauthorized: false,   // cert auto-signé Synology
      headers:          options.headers || {},
    }
    const req = lib.request(reqOptions, (res) => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => {
        try { resolve(JSON.parse(data)) }
        catch { resolve(data) }
      })
    })
    req.on('error', reject)
    if (options.body) req.write(options.body)
    req.end()
  })
}

// ─── IPC handlers ────────────────────────────────────────────────────────────
ipcMain.handle('syno-fetch', async (_, { url }) => {
  return nasRequest(url)
})

ipcMain.handle('syno-login', async (_, { url, body }) => {
  const result = await nasRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) },
    body,
  })
  return result
})

ipcMain.handle('store-get', async (_, key) => {
  const s = await getStore()
  return s.get(key)
})

ipcMain.handle('store-set', async (_, key, value) => {
  const s = await getStore()
  s.set(key, value)
})

ipcMain.handle('store-delete', async (_, key) => {
  const s = await getStore()
  s.delete(key)
})

// ─── Settings ────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  nasHost:      '192.168.1.112',
  nasPort:      5001,
  nasProtocol:  'https',
  netIface:     'eth1',
  dashboardUrl: 'http://192.168.1.112:3000',
}

ipcMain.handle('get-settings', async () => {
  const s = await getStore()
  return { ...DEFAULT_SETTINGS, ...s.get('settings', {}) }
})

ipcMain.handle('save-settings', async (_, settings) => {
  const s = await getStore()
  s.set('settings', settings)
})

ipcMain.handle('open-dashboard', async () => {
  const s    = await getStore()
  const cfg  = { ...DEFAULT_SETTINGS, ...s.get('settings', {}) }
  shell.openExternal(cfg.dashboardUrl)
})

ipcMain.handle('window-hide', () => win?.hide())

// ─── App ready ───────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Pas d'icône dans le Dock
  if (app.dock) app.dock.hide()

  createWindow()
  createTray()
})

app.on('window-all-closed', (e) => e.preventDefault())
