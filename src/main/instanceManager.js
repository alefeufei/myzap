const { WebContentsView, session, shell, Menu } = require('electron');
const { getServiceDefinition } = require('./services');

/**
 * Strips Electron and app-specific tokens from the default Chromium User-Agent
 * so WhatsApp Web, Discord, and Telegram Web treat it as a modern Chrome browser.
 */
function buildCleanUserAgent(rawUa) {
  return rawUa
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*myzap\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isInternalUrl(urlString, internalHosts) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'about:' || parsed.protocol === 'blob:') return true;
    const host = parsed.hostname.toLowerCase();
    return internalHosts.some(
      (allowed) => host === allowed || host.endsWith('.' + allowed)
    );
  } catch {
    return false;
  }
}

class InstanceManager {
  constructor(mainWindow, store, onStateChange) {
    this.mainWindow = mainWindow;
    this.store = store;
    this.onStateChange = onStateChange;
    this.views = new Map(); // instanceId -> { view, unreadCount, isLoading, lastError }
    this.sidebarWidth = store.getSettings().sidebarCollapsed ? 68 : 220;
    this.modalOpen = false;
    this.cleanUserAgent = buildCleanUserAgent(
      mainWindow.webContents.getUserAgent()
    );

    this.mainWindow.on('resize', () => this.layoutActiveView());
    this.mainWindow.on('maximize', () => this.layoutActiveView());
    this.mainWindow.on('unmaximize', () => this.layoutActiveView());
  }

  initAllEnabled() {
    const instances = this.store.getInstances();
    const activeId = this.store.getActiveInstanceId();

    // Load active instance immediately, stagger others slightly for smooth startup
    const activeInst = instances.find((i) => i.id === activeId && i.enabled);
    if (activeInst) {
      this.#ensureView(activeInst);
    }

    let delay = 350;
    for (const inst of instances) {
      if (!inst.enabled || inst.id === activeId) continue;
      setTimeout(() => {
        if (!this.mainWindow.isDestroyed()) {
          const current = this.store.getInstance(inst.id);
          if (current && current.enabled) {
            this.#ensureView(current);
          }
        }
      }, delay);
      delay += 350;
    }

    this.layoutActiveView();
  }

  #configureSession(ses, instance) {
    ses.setUserAgent(this.cleanUserAgent);

    const settings = this.store.getSettings();
    if (settings.spellcheck) {
      try {
        ses.setSpellCheckerLanguages(['pt-BR', 'en-US']);
      } catch {
        // Fallback if a dictionary isn't available
      }
    }

    const allowedPermissions = new Set([
      'notifications',
      'media',
      'mediaKeySystem',
      'clipboard-read',
      'clipboard-sanitized-write',
      'display-capture',
      'fullscreen',
    ]);

    ses.setPermissionRequestHandler((_webContents, permission, callback) => {
      if (permission === 'notifications' && instance.muted) {
        callback(false);
        return;
      }
      callback(allowedPermissions.has(permission));
    });

    ses.setPermissionCheckHandler((_webContents, permission) => {
      if (permission === 'notifications' && instance.muted) {
        return false;
      }
      return allowedPermissions.has(permission);
    });
  }

  #ensureView(instance) {
    if (this.views.has(instance.id)) {
      return this.views.get(instance.id);
    }

    const service = getServiceDefinition(instance.serviceType);
    if (!service) return null;

    const partition = `persist:instance-${instance.id}`;
    const ses = session.fromPartition(partition);
    this.#configureSession(ses, instance);

    const view = new WebContentsView({
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: this.store.getSettings().spellcheck,
      },
    });

    const entry = {
      view,
      unreadCount: 0,
      isLoading: true,
      lastError: null,
    };
    this.views.set(instance.id, entry);

    const wc = view.webContents;
    wc.setUserAgent(this.cleanUserAgent);
    wc.setAudioMuted(Boolean(instance.muted));

    // Attach to window and position
    this.mainWindow.contentView.addChildView(view);
    const isActive =
      this.store.getActiveInstanceId() === instance.id && !this.modalOpen;
    view.setVisible(isActive);
    if (isActive) {
      this.#applyBounds(view);
    }

    // Track loading & unread count from title
    wc.on('did-start-loading', () => {
      entry.isLoading = true;
      entry.lastError = null;
      this.onStateChange();
    });

    wc.on('did-stop-loading', () => {
      entry.isLoading = false;
      this.onStateChange();
    });

    wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // Ignore aborted/subframe loads
      entry.isLoading = false;
      entry.lastError = `${errorDescription} (${errorCode}) — ${validatedURL}`;
      this.onStateChange();
    });

    wc.on('page-title-updated', (_event, title) => {
      const latestInst = this.store.getInstance(instance.id);
      if (latestInst && latestInst.muted) {
        entry.unreadCount = 0;
      } else {
        entry.unreadCount = service.parseUnreadCount(title);
      }
      this.onStateChange();
    });

    // External links open in Windows default browser
    wc.setWindowOpenHandler(({ url }) => {
      if (isInternalUrl(url, service.internalHosts)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            autoHideMenuBar: true,
            webPreferences: {
              session: ses,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }
      shell.openExternal(url);
      return { action: 'deny' };
    });

    // Context menu for copy/paste, reload, devtools
    wc.on('context-menu', (_event, params) => {
      const template = [];
      if (params.isEditable) {
        template.push(
          { label: 'Desfazer', role: 'undo' },
          { label: 'Refazer', role: 'redo' },
          { type: 'separator' },
          { label: 'Recortar', role: 'cut' },
          { label: 'Copiar', role: 'copy' },
          { label: 'Colar', role: 'paste' },
          { label: 'Selecionar tudo', role: 'selectAll' }
        );
      } else if (params.selectionText) {
        template.push({ label: 'Copiar', role: 'copy' });
      }

      if (params.linkURL) {
        if (template.length) template.push({ type: 'separator' });
        template.push({
          label: 'Abrir link no navegador',
          click: () => shell.openExternal(params.linkURL),
        });
      }

      if (template.length) template.push({ type: 'separator' });
      template.push(
        {
          label: 'Recarregar instância',
          click: () => wc.reload(),
        },
        {
          label: 'Inspecionar (DevTools)',
          click: () => wc.openDevTools({ mode: 'detach' }),
        }
      );

      const menu = Menu.buildFromTemplate(template);
      menu.popup({ window: this.mainWindow });
    });

    const targetUrl =
      instance.customUrl && instance.customUrl.trim()
        ? instance.customUrl.trim()
        : service.url;
    wc.loadURL(targetUrl);

    return entry;
  }

  #applyBounds(view) {
    if (this.mainWindow.isDestroyed()) return;
    const { width, height } = this.mainWindow.getContentBounds();
    const x = Math.max(0, this.sidebarWidth);
    view.setBounds({
      x,
      y: 0,
      width: Math.max(0, width - x),
      height: Math.max(0, height),
    });
  }

  layoutActiveView() {
    const activeId = this.store.getActiveInstanceId();
    for (const [id, entry] of this.views.entries()) {
      const shouldShow = id === activeId && !this.modalOpen;
      entry.view.setVisible(shouldShow);
      if (shouldShow) {
        this.#applyBounds(entry.view);
      }
    }
  }

  setSidebarWidth(width) {
    this.sidebarWidth = width;
    this.layoutActiveView();
  }

  setModalOpen(isOpen) {
    this.modalOpen = Boolean(isOpen);
    this.layoutActiveView();
  }

  switchTo(id) {
    const inst = this.store.getInstance(id);
    if (!inst || !inst.enabled) return false;
    this.store.setActiveInstanceId(id);
    this.#ensureView(inst);
    this.layoutActiveView();
    this.onStateChange();
    return true;
  }

  syncInstance(inst) {
    const existing = this.views.get(inst.id);
    if (!inst.enabled) {
      if (existing) {
        this.destroyView(inst.id);
      }
      return;
    }
    if (existing) {
      existing.view.webContents.setAudioMuted(Boolean(inst.muted));
      if (inst.muted) {
        existing.unreadCount = 0;
      }
    } else if (this.store.getActiveInstanceId() === inst.id) {
      this.#ensureView(inst);
    }
    this.layoutActiveView();
  }

  reloadInstance(id) {
    const entry = this.views.get(id);
    if (entry) {
      entry.view.webContents.reload();
    } else {
      const inst = this.store.getInstance(id);
      if (inst && inst.enabled) {
        this.#ensureView(inst);
      }
    }
  }

  async clearInstanceSession(id) {
    const inst = this.store.getInstance(id);
    if (!inst) return;
    const partition = `persist:instance-${inst.id}`;
    const ses = session.fromPartition(partition);
    await ses.clearStorageData();
    await ses.clearCache();
    this.reloadInstance(id);
  }

  openDevTools(id) {
    const entry = this.views.get(id);
    if (entry) {
      entry.view.webContents.openDevTools({ mode: 'detach' });
    }
  }

  destroyView(id) {
    const entry = this.views.get(id);
    if (!entry) return;
    try {
      this.mainWindow.contentView.removeChildView(entry.view);
      entry.view.webContents.close();
    } catch {
      // Ignore if already destroyed
    }
    this.views.delete(id);
  }

  getRuntimeState() {
    const state = {};
    for (const [id, entry] of this.views.entries()) {
      state[id] = {
        unreadCount: entry.unreadCount,
        isLoading: entry.isLoading,
        lastError: entry.lastError,
        isLoaded: true,
      };
    }
    return state;
  }

  getTotalUnread() {
    let total = 0;
    for (const entry of this.views.values()) {
      total += entry.unreadCount || 0;
    }
    return total;
  }
}

module.exports = { InstanceManager };
