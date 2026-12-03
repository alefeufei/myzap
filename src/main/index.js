const path = require('node:path');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  nativeImage,
  globalShortcut,
} = require('electron');
const { ConfigStore } = require('./store');
const { InstanceManager } = require('./instanceManager');
const { getAllServices, getServiceDefinition } = require('./services');

// Ensure Windows notifications and taskbar grouping work properly
app.setAppUserModelId('com.myzap.desktop');

// Single-instance lock so opening MyZap again focuses the existing window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let tray = null;
let store = null;
let instanceManager = null;
let isQuitting = false;

function getAssetPath(filename) {
  return path.join(__dirname, '..', '..', 'assets', filename);
}

function buildStatePayload() {
  const config = store.getAll();
  const runtime = instanceManager ? instanceManager.getRuntimeState() : {};
  return {
    services: getAllServices().map(({ id, name, url, color, description }) => ({
      id,
      name,
      url,
      color,
      description,
    })),
    instances: config.instances.map((inst) => ({
      ...inst,
      ...(runtime[inst.id] || {
        unreadCount: 0,
        isLoading: false,
        lastError: null,
        isLoaded: false,
      }),
    })),
    activeInstanceId: config.activeInstanceId,
    settings: config.settings,
    totalUnread: instanceManager ? instanceManager.getTotalUnread() : 0,
  };
}

function broadcastState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const payload = buildStatePayload();
  mainWindow.webContents.send('app:state-updated', payload);

  const total = payload.totalUnread;
  mainWindow.setTitle(total > 0 ? `MyZap (${total})` : 'MyZap');

  if (tray) {
    tray.setToolTip(total > 0 ? `MyZap — ${total} não lida(s)` : 'MyZap');
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  const iconPath = getAssetPath('tray-icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 32, height: 32 });
  tray = new Tray(icon);
  tray.setToolTip('MyZap');

  const updateTrayMenu = () => {
    const instances = store ? store.getInstances().filter((i) => i.enabled) : [];
    const instanceItems = instances.map((inst) => ({
      label: inst.name,
      click: () => {
        showMainWindow();
        instanceManager.switchTo(inst.id);
      },
    }));

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Abrir MyZap', click: showMainWindow },
      { type: 'separator' },
      ...instanceItems,
      ...(instanceItems.length ? [{ type: 'separator' }] : []),
      {
        label: 'Sair',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
  };

  updateTrayMenu();
  tray.on('click', () => {
    if (mainWindow && mainWindow.isVisible()) {
      mainWindow.focus();
    } else {
      showMainWindow();
    }
  });
  tray.on('right-click', updateTrayMenu);
}

function createMainWindow() {
  const bounds = store.getWindowBounds();
  const iconPath = getAssetPath('icon.png');

  mainWindow = new BrowserWindow({
    width: bounds.width || 1280,
    height: bounds.height || 820,
    minWidth: 820,
    minHeight: 560,
    title: 'MyZap',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#111318',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'shellPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  instanceManager = new InstanceManager(mainWindow, store, broadcastState);

  mainWindow.webContents.once('did-finish-load', () => {
    instanceManager.initAllEnabled();
    broadcastState();
  });

  // Save window size on resize/move
  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized()) return;
    const { width, height } = mainWindow.getBounds();
    store.setWindowBounds({ width, height });
  };
  mainWindow.on('resized', saveBounds);

  // Minimize / Close to tray on Windows
  mainWindow.on('minimize', (event) => {
    if (store.getSettings().minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && store.getSettings().closeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:get-state', () => buildStatePayload());

  ipcMain.handle('instance:switch', (_event, id) => {
    const ok = instanceManager.switchTo(id);
    return { ok, state: buildStatePayload() };
  });

  ipcMain.handle('instance:add', (_event, { serviceType, name, customUrl }) => {
    const service = getServiceDefinition(serviceType);
    if (!service) throw new Error(`Serviço desconhecido: ${serviceType}`);

    const cleanName = (name || service.name).trim();
    const id = `${serviceType}-${Date.now().toString(36)}`;
    const newInst = store.addInstance({
      id,
      serviceType,
      name: cleanName,
      enabled: true,
      muted: false,
      customUrl: (customUrl || '').trim(),
    });
    instanceManager.switchTo(newInst.id);
    broadcastState();
    return newInst;
  });

  ipcMain.handle('instance:update', (_event, id, patch) => {
    const updated = store.updateInstance(id, patch);
    if (!updated) return null;
    instanceManager.syncInstance(updated);
    broadcastState();
    return updated;
  });

  ipcMain.handle('instance:remove', (_event, id) => {
    instanceManager.destroyView(id);
    store.removeInstance(id);
    const nextId = store.getActiveInstanceId();
    if (nextId) {
      instanceManager.switchTo(nextId);
    }
    broadcastState();
    return true;
  });

  ipcMain.handle('instance:reorder', (_event, orderedIds) => {
    store.reorderInstances(orderedIds);
    broadcastState();
    return true;
  });

  ipcMain.handle('instance:reload', (_event, id) => {
    instanceManager.reloadInstance(id);
    return true;
  });

  ipcMain.handle('instance:clear-session', async (_event, id) => {
    await instanceManager.clearInstanceSession(id);
    return true;
  });

  ipcMain.handle('instance:devtools', (_event, id) => {
    instanceManager.openDevTools(id);
    return true;
  });

  ipcMain.handle('settings:update', (_event, patch) => {
    const updated = store.updateSettings(patch);
    if (typeof patch.launchAtStartup === 'boolean') {
      app.setLoginItemSettings({ openAtLogin: patch.launchAtStartup });
    }
    if (typeof patch.sidebarCollapsed === 'boolean') {
      instanceManager.setSidebarWidth(patch.sidebarCollapsed ? 68 : 220);
    }
    broadcastState();
    return updated;
  });

  ipcMain.handle('ui:set-modal-open', (_event, isOpen) => {
    instanceManager.setModalOpen(isOpen);
    return true;
  });

  ipcMain.handle('ui:set-sidebar-width', (_event, width) => {
    instanceManager.setSidebarWidth(width);
    return true;
  });
}

function registerShortcuts() {
  // Ctrl+1..9 switches between enabled instances
  for (let i = 1; i <= 9; i++) {
    globalShortcut.register(`CommandOrControl+${i}`, () => {
      if (!mainWindow || !mainWindow.isFocused()) return;
      const enabled = store.getInstances().filter((inst) => inst.enabled);
      const target = enabled[i - 1];
      if (target) {
        instanceManager.switchTo(target.id);
      }
    });
  }
}

app.on('second-instance', () => {
  showMainWindow();
});

app.whenReady().then(() => {
  store = new ConfigStore();
  registerIpcHandlers();
  createMainWindow();
  createTray();
  registerShortcuts();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
