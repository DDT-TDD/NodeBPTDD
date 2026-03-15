import { app, BrowserWindow, ipcMain, dialog, shell, Menu, type MenuItemConstructorOptions } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(__dirname, '../public')
const iconPath = path.join(process.env.VITE_PUBLIC || '', 'icon.ico')


let win: BrowserWindow | null

const getSenderWindow = (event: Electron.IpcMainInvokeEvent) => BrowserWindow.fromWebContents(event.sender) ?? win ?? undefined

const toBuffer = (data: unknown): Buffer => {
  if (typeof data === 'string') {
    return Buffer.from(data, 'utf-8')
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data)
  }

  if (
    data &&
    typeof data === 'object' &&
    'type' in data &&
    (data as { type?: string }).type === 'Buffer' &&
    Array.isArray((data as { data?: unknown[] }).data)
  ) {
    const bufferPayload = data as unknown as { data: number[] }
    return Buffer.from(bufferPayload.data)
  }

  throw new Error('Unsupported file payload.')
}

function createWindow() {
  win = new BrowserWindow({
    icon: iconPath,
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(process.env.DIST || '', 'index.html'))
  }
}

function createAppMenu() {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: 'Alt+F4',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About NodeBPTDD',
          click: () => {
            win?.webContents.send('menu-open-about')
          },
        },
        {
          type: 'separator',
        },
        {
          label: 'GitHub Repository',
          click: async () => {
            await shell.openExternal('https://github.com/DDT-TDD')
          },
        },
      ],
    },
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  createAppMenu()
  createWindow()
})

// IPC Handlers
ipcMain.handle('show-open-dialog', async (event, options) => {
  const senderWindow = getSenderWindow(event)
  return senderWindow ? dialog.showOpenDialog(senderWindow, options) : dialog.showOpenDialog(options)
})

ipcMain.handle('show-save-dialog', async (event, options) => {
  const senderWindow = getSenderWindow(event)
  return senderWindow ? dialog.showSaveDialog(senderWindow, options) : dialog.showSaveDialog(options)
})

ipcMain.handle('read-file', async (event, filePath) => {
  return fs.readFileSync(filePath)
})

ipcMain.handle('write-file', async (event, filePath, data) => {
  fs.writeFileSync(filePath, toBuffer(data))
})

ipcMain.handle('backup-file', async (event, filePath) => {
  const backupPath = `${filePath}.bak`
  fs.copyFileSync(filePath, backupPath)
})

ipcMain.handle('open-external', async (event, url: string) => {
  await shell.openExternal(url)
})
