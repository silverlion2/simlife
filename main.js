const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

if (process.env.SIMLIFE_TEST_RENDERER === 'canvas') {
  app.disableHardwareAcceleration();
}

if (process.env.SIMLIFE_TEST_USER_DATA) {
  app.setPath('userData', path.resolve(process.env.SIMLIFE_TEST_USER_DATA));
} else {
  const appData = process.env.APPDATA;

  if (appData) {
    const legacyUserData = path.join(appData, 'the-game');
    const brandedUserData = path.join(appData, 'SimLife Hearthbyte Edition');

    try {
      const legacyLocalStorage = path.join(legacyUserData, 'Local Storage');
      const brandedLocalStorage = path.join(brandedUserData, 'Local Storage');
      if (fs.existsSync(legacyLocalStorage) && !fs.existsSync(brandedLocalStorage)) {
        fs.cpSync(legacyLocalStorage, brandedLocalStorage, { recursive: true });
      }
      app.setPath('userData', brandedUserData);
    } catch (error) {
      console.warn('Failed to migrate the legacy SimLife profile', error);
    }
  }
}

/** @type {ReturnType<typeof import('steamworks.js').init> | null} */
let client = null;
const steamAppId = Number.parseInt(process.env.SIMLIFE_STEAM_APP_ID || '', 10);
if (Number.isInteger(steamAppId) && steamAppId > 0) {
  try {
    const steamworks = require('steamworks.js');
    client = steamworks.init(steamAppId);
    steamworks.electronEnableSteamOverlay();
  } catch (error) {
    console.warn('Failed to initialize Steamworks', error);
  }
}

function createWindow() {
  const classic = process.argv.includes('--classic');
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    ...(!classic ? {
      backgroundColor: '#08141e',
      autoHideMenuBar: true,
      useContentSize: true,
      minWidth: 960,
      minHeight: 600,
    } : {}),
    icon: classic ? undefined : path.join(__dirname, 'assets', 'frost', 'compass.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    }
  });

  if (!classic) mainWindow.setMenu(null);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', event => event.preventDefault());

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('Renderer process exited:', details.reason, details.exitCode);
  });

  const testRenderer = process.env.SIMLIFE_TEST_RENDERER;
  const loadOptions = testRenderer ? { query: { renderer: testRenderer } } : undefined;
  mainWindow.loadFile(classic ? 'classic.html' : 'index.html', loadOptions);
}

app.whenReady().then(() => {
  ipcMain.handle('steam-get-name', () => {
    return client ? client.localplayer.getName() : 'Guest';
  });
  ipcMain.handle('steam-activate-achievement', (event, achId) => {
    const safeAchievementId = typeof achId === 'string' && /^[A-Za-z0-9_]{1,128}$/.test(achId);
    if (client && safeAchievementId) {
      try {
        client.achievement.activate(achId);
        return true;
      } catch (err) {
        console.error(err);
      }
    }
    return false;
  });

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
