const { app, BrowserWindow, dialog } = require("electron");
const { autoUpdater } = require("electron-updater");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");

let backend;
let mainWindow;
let quitting = false;
let backendPort;

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = address.port;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function backendPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "backend", "whatsapp.exe")
    : path.join(__dirname, "..", "build", "backend", "whatsapp.exe");
}

async function startBackend() {
  const executable = backendPath();
  if (!fs.existsSync(executable)) {
    throw new Error("Backend GOWA tidak ditemukan: " + executable);
  }

  const dataDir = path.join(app.getPath("userData"), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  backendPort = await findFreePort();

  backend = spawn(executable, ["rest"], {
    cwd: dataDir,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      APP_HOST: "127.0.0.1",
      APP_PORT: String(backendPort),
      APP_UI_ENABLED: "true",
      APP_UI_AUTO_UPDATE: "true",
    },
  });

  let recentLogs = "";
  const capture = (chunk) => {
    recentLogs = (recentLogs + chunk.toString()).slice(-12000);
  };
  backend.stdout.on("data", capture);
  backend.stderr.on("data", capture);

  backend.once("exit", (code) => {
    if (!quitting && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showErrorBox("GOWA berhenti", `Backend berhenti (kode ${code ?? "unknown"}).\n\n${recentLogs.slice(-5000)}`);
    }
  });

  const url = `http://127.0.0.1:${backendPort}/`;
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (backend.exitCode !== null) {
      throw new Error("Backend GOWA gagal dijalankan.\n" + recentLogs.slice(-5000));
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return url;
    } catch (_) {
      // Backend is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Waktu tunggu backend GOWA habis.\n" + recentLogs.slice(-5000));
}

async function createWindow() {
  const url = await startBackend();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    title: "GOWA Desktop",
    backgroundColor: "#111827",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith("http://127.0.0.1:" + backendPort + "/")) {
      return { action: "allow" };
    }
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, target) => {
    if (!target.startsWith("http://127.0.0.1:" + backendPort + "/")) event.preventDefault();
  });
  await mainWindow.loadURL(url);
}

function configureAutoUpdates() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;

  autoUpdater.on("update-available", (info) => {
    console.info("GOWA Desktop update tersedia:", info.version);
  });

  autoUpdater.on("update-downloaded", async (info) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const choice = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Pembaruan GOWA Desktop siap",
      message: `Versi ${info.version} sudah diunduh.`,
      detail: "Mulai ulang aplikasi untuk memasang pembaruan. Data dan sesi WhatsApp tetap tersimpan.",
      buttons: ["Mulai ulang sekarang", "Nanti"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (choice.response === 0) {
      quitting = true;
      autoUpdater.quitAndInstall(false, true);
    }
  });

  autoUpdater.on("error", (error) => {
    // Update failures should not prevent the existing app from starting.
    console.error("Pemeriksaan/pemasangan update GOWA gagal:", error);
  });

  // Check after the dashboard is available so update checks never block startup.
  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify().catch((error) => {
      console.error("Gagal memeriksa update GOWA:", error);
    });
  }, 10000);
}

app.whenReady().then(async () => {
  try {
    await createWindow();
    configureAutoUpdates();
  } catch (error) {
    dialog.showErrorBox("GOWA Desktop gagal dibuka", error.message || String(error));
    app.quit();
  }
});

app.on("before-quit", () => {
  quitting = true;
  if (backend && !backend.killed) backend.kill();
});
app.on("window-all-closed", () => app.quit());
