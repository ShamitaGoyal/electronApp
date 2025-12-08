// Load environment variables from .env file
// This must be done before any other imports that use process.env
require('dotenv').config();

const { app, BrowserWindow } = require('electron/main')
require('./main'); // Import IPC handlers
const env = process.env.NODE_ENV || 'development';

// Suppress GPU-related warnings (these are harmless Chromium warnings)
// These warnings appear because Electron/Chromium tries to use GPU acceleration
// but some systems don't support it properly - it's safe to ignore
// We filter them from console output to keep logs clean

// Filter stderr for GPU warnings (these come from Chromium's GPU process)
const originalStderrWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, encoding, fd) => {
  const message = chunk.toString();
  // Filter out harmless GPU warnings
  if (
    message.includes('SharedImageManager') ||
    message.includes('skia_output_device') ||
    message.includes('Invalid mailbox') ||
    message.includes('ProduceOverlay') ||
    message.includes('gpu/command_buffer')
  ) {
    return true; // Suppress GPU warnings
  }
  return originalStderrWrite(chunk, encoding, fd);
};

// If development environment
if (env === 'development') {
  try {
    require('electron-reloader')(module, {
      debug: true,
      watchRenderer: true
    });
  } catch (_) { console.log('Error'); }
}

const createWindow = () => {
  const win = new BrowserWindow({
    width: 365,
    height: 270,
    frame: false,
    webPreferences: {
      preload: require('path').join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Suppress GPU warnings in renderer
  win.webContents.on('console-message', (event, level, message) => {
    if (
      message.includes('SharedImageManager') ||
      message.includes('skia_output_device') ||
      message.includes('Invalid mailbox')
    ) {
      event.preventDefault(); // Suppress GPU warnings
    }
  });

  win.loadFile('index.html')
  // win.webContents.openDevTools();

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



