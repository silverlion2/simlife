const { app, BrowserWindow, ipcMain, dialog } = require('electron');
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

// Decide ownership after selecting the profile. Classic uses separate save keys.
const classic = process.argv.includes('--classic');
const primary = classic || app.requestSingleInstanceLock();
let leaving = false;
/** @type {import('electron').BrowserWindow | null} */
let active = null;
function surface() {
  if (!app.isReady() || leaving) return;
  if (!active || active.isDestroyed()) return createWindow();
  if (active.isMinimized()) active.restore();
  if (!active.isVisible()) active.show();
  active.focus();
}

/** @type {ReturnType<typeof import('steamworks.js').init> | null} */
let client = null;
const steamAppId = Number.parseInt(process.env.SIMLIFE_STEAM_APP_ID || '', 10);
if (primary && Number.isInteger(steamAppId) && steamAppId > 0) {
  try {
    const steamworks = require('steamworks.js');
    client = steamworks.init(steamAppId);
    steamworks.electronEnableSteamOverlay();
  } catch (error) {
    console.warn('Failed to initialize Steamworks', error);
  }
}

function createWindow() {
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

  active = mainWindow;
  mainWindow.once('closed', () => {
    if (active === mainWindow) active = null;
  });
  if (!classic) mainWindow.setMenu(null);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', event => event.preventDefault());

  const testRenderer = process.env.SIMLIFE_TEST_RENDERER;
  /** @type {Record<string, string>} */
  const query = testRenderer ? { renderer: testRenderer } : {};
  const file = classic ? 'classic.html' : 'index.html';
  let lastRecovery = 0;
  // Recover once from an unexpected renderer loss. Avoid restart loops if
  // the user's graphics driver keeps failing before the port has loaded.
  mainWindow.webContents.on('render-process-gone', async (event, details) => {
    if (leaving || mainWindow.isDestroyed() || details.reason === 'clean-exit') return;
    console.error('Renderer process exited:', details.reason, details.exitCode);
    if (classic) return;
    if (Date.now() - lastRecovery < 90000) {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: '烬誓 · 霜港',
        message: '游戏画面再次中断',
        detail: '可以从上次自动存档返回港城，或关闭游戏后再试。',
        buttons: ['返回港城', '关闭游戏'],
        defaultId: 0,
        cancelId: 1,
      });
      if (leaving || mainWindow.isDestroyed()) return;
      if (response !== 0) return app.quit();
    }
    lastRecovery = Date.now();
    try {
      await mainWindow.loadFile(file, { query: { ...query, recovery: 'port' } });
    } catch (error) {
      if (!leaving && !mainWindow.isDestroyed()) {
        console.error('Unable to reopen the port:', error);
        dialog.showErrorBox('烬誓 · 霜港', '无法重新载入游戏。请检查本地游戏文件后再试。');
      }
    }
  });
  mainWindow.loadFile(file, { query });
}

function launch() {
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

  surface();
}

if (!primary) {
  app.quit();
} else {
  app.on('before-quit', () => { leaving = true; });
  app.on('second-instance', surface);
  app.on('activate', surface);
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.whenReady().then(launch);
}
