"use strict";
// Use the packaged game's engine and normal file security settings.
const { app, BrowserWindow } = require("electron");
app.setPath("userData", process.env.FROST_OFFLINE_DIR);
app.on("window-all-closed", () => {});
let win;
app.on("activate", open);
function open() {
  if (win && !win.isDestroyed()) return;
  win = new BrowserWindow({
    width: 1366,
    height: 768,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadURL("about:blank");
}
app.whenReady().then(open);
