import path from 'node:path'
import process from 'node:process'
import { app, BrowserWindow, shell } from 'electron'

app.commandLine.appendSwitch('log-level', '3')
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('enable-gpu-rasterization')
app.commandLine.appendSwitch('enable-zero-copy')
app.commandLine.appendSwitch('enable-hardware-overlays', 'single-fullscreen,single-on-top')
app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization')

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'Dao of Ink',
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 728,
    center: true,
    fullscreen: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
  })

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.key !== 'F11')
      return

    event.preventDefault()

    if (mainWindow && !input.isAutoRepeat)
      mainWindow.setFullScreen(!mainWindow.isFullScreen())
  })

  // Open external links in default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url)

      return { action: 'deny' }
    }

    return { action: 'allow' }
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    mainWindow.loadURL(devUrl).catch(() => {
      // Fallback if dev server is not ready yet
      const distPath = path.join(__dirname, '../../client/dist/index.html')
      mainWindow?.loadFile(distPath)
    })
  }
  else {
    const distPath = path.join(__dirname, '../../client/dist/index.html')
    mainWindow.loadFile(distPath)
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
