const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// 1. Resolve target mode with robust multi-tier fallback
let mode = null;

// Method A: Check CLI arguments
for (const arg of process.argv) {
  if (arg.startsWith('--mode=')) {
    mode = arg.split('=')[1].toLowerCase().trim();
  } else if (arg === '--admin' || arg === 'admin') {
    mode = 'admin';
  } else if (arg === '--security' || arg === 'security') {
    mode = 'security';
  } else if (arg === '--student' || arg === 'student') {
    mode = 'student';
  }
}

// Method B: Check environment variable
if (!mode) {
  const envMode = (process.env.ELECTRON_APP_MODE || '').toLowerCase().trim();
  if (envMode === 'admin' || envMode === 'security' || envMode === 'student') {
    mode = envMode;
  }
}

// Method C: Check executable binary name (e.g. "CampusShield Admin Portal.exe")
if (!mode) {
  try {
    const execName = path.basename(process.execPath).toLowerCase();
    if (execName.includes('admin')) mode = 'admin';
    else if (execName.includes('security')) mode = 'security';
    else if (execName.includes('student')) mode = 'student';
  } catch {}
}

// Method D: Check mode.json packaged with the app
if (!mode) {
  try {
    const modeConfigPath = path.join(__dirname, 'mode.json');
    if (fs.existsSync(modeConfigPath)) {
      const data = JSON.parse(fs.readFileSync(modeConfigPath, 'utf8'));
      if (data && data.mode) {
        mode = data.mode.toLowerCase().trim();
      }
    }
  } catch {}
}

// Fallback to student
if (mode !== 'admin' && mode !== 'security' && mode !== 'student') {
  mode = 'student';
}

const MODE_PROFILES = {
  admin: {
    mode: 'admin',
    title: 'CampusShield — Administrator Console',
    appId: 'com.campusshield.admin',
    iconName: 'admin-icon-512.png',
    devPort: 3001,
    landingPath: '/admin',
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700
  },
  security: {
    mode: 'security',
    title: 'CampusShield — Tactical Security Operations (SOC)',
    appId: 'com.campusshield.security',
    iconName: 'security-icon-512.png',
    devPort: 3002,
    landingPath: '/security',
    width: 1520,
    height: 950,
    minWidth: 1100,
    minHeight: 720
  },
  student: {
    mode: 'student',
    title: 'CampusShield — Student & Faculty SOS Hub',
    appId: 'com.campusshield.student',
    iconName: 'student-icon-512.png',
    devPort: 3003,
    landingPath: '/student',
    width: 480,
    height: 880,
    minWidth: 420,
    minHeight: 650
  }
};

const activeProfile = MODE_PROFILES[mode];
console.log(`[CampusShield Desktop] Launching ${activeProfile.title} [${mode}]`);

// 2. Suppress disk cache & GPU caching errors
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disable-http-cache');

// 3. User Data Isolation per mode so all 3 executables can run simultaneously
const appDataPath = app.getPath('appData');
const isolatedUserData = path.join(appDataPath, `CampusShield_${mode}`);
try {
  if (!fs.existsSync(isolatedUserData)) {
    fs.mkdirSync(isolatedUserData, { recursive: true });
  }
} catch {}
app.setPath('userData', isolatedUserData);
app.setName(`CampusShield_${mode}`);

// 4. Single Instance Lock per mode
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  console.log(`[CampusShield Desktop] Another instance of ${mode} is already running. Focusing window.`);
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

let mainWindow = null;

function createWindow() {
  let windowIcon;
  try {
    const iconPath = path.join(__dirname, 'icons', activeProfile.iconName);
    if (fs.existsSync(iconPath)) {
      windowIcon = iconPath;
    }
  } catch {}

  mainWindow = new BrowserWindow({
    width: activeProfile.width,
    height: activeProfile.height,
    minWidth: activeProfile.minWidth,
    minHeight: activeProfile.minHeight,
    title: activeProfile.title,
    icon: windowIcon,
    autoHideMenuBar: true,
    backgroundColor: '#020617', // Match dark slate-950 theme immediately
    show: false, // Prevent white flicker while assets load
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false // Allows loopback proxy and local media
    }
  });

  // Smoothly show window once content is ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Renderer event listeners
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`[CampusShield Desktop] Page failed to load (${errorCode}): ${errorDescription} at ${validatedURL}`);
  });

  mainWindow.webContents.on('console-message', (_event, _level, message) => {
    console.log(`[Renderer] [${mode}] ${message}`);
  });

  // Shortcut: Press F12 to open DevTools
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

  if (isDev) {
    const devUrl = `http://localhost:${activeProfile.devPort}${activeProfile.landingPath}`;
    console.log(`[CampusShield Desktop] Loading dev server: ${devUrl}`);
    mainWindow.loadURL(devUrl).catch(() => {
      console.warn(`[CampusShield Desktop] Dev server not responding at ${devUrl}, loading packaged build...`);
      loadAppHtml();
    });
  } else {
    loadAppHtml();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function loadAppHtml() {
  // First check inside packaged app: dist/index.html
  const internalDist = path.join(__dirname, 'dist', 'index.html');
  // Secondary fallback: external ../frontend/dist/<mode>/index.html
  const externalDist = path.resolve(__dirname, '..', 'frontend', 'dist', mode, 'index.html');

  const targetFile = fs.existsSync(internalDist) ? internalDist : (fs.existsSync(externalDist) ? externalDist : null);

  if (targetFile) {
    console.log(`[CampusShield Desktop] Loading ${mode} UI from: ${targetFile}`);
    mainWindow.loadFile(targetFile, {
      search: `mode=${mode}`,
      hash: mode
    });
  } else {
    mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
      <body style="background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;">
        <h1 style="color:#ef4444;">CampusShield Web Assets Missing</h1>
        <p>Could not locate the web build for ${mode}. Please run:</p>
        <pre style="background:#1e293b;padding:16px;border-radius:8px;display:inline-block;color:#38bdf8;">npm run build:${mode}</pre>
      </body>
    `)}`);
  }
}

// IPC Handlers
ipcMain.handle('get-app-mode', () => mode);

ipcMain.handle('desktop-notification', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    let iconPath;
    try {
      const p = path.join(__dirname, 'icons', activeProfile.iconName);
      if (fs.existsSync(p)) iconPath = p;
    } catch {}

    new Notification({
      title: title || '🚨 CAMPUS EMERGENCY ALERT',
      body: body || 'Emergency panic button triggered!',
      icon: iconPath,
      urgency: 'critical'
    }).show();
    return true;
  }
  return false;
});

ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
