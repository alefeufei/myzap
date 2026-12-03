const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

const DEFAULT_CONFIG = {
  instances: [
    {
      id: 'whatsapp-default',
      serviceType: 'whatsapp',
      name: 'WhatsApp',
      enabled: true,
      muted: false,
      customUrl: '',
    },
    {
      id: 'discord-default',
      serviceType: 'discord',
      name: 'Discord',
      enabled: true,
      muted: false,
      customUrl: '',
    },
    {
      id: 'telegram-default',
      serviceType: 'telegram',
      name: 'Telegram',
      enabled: true,
      muted: false,
      customUrl: '',
    },
  ],
  activeInstanceId: 'whatsapp-default',
  settings: {
    theme: 'system', // 'system' | 'light' | 'dark'
    sidebarCollapsed: false,
    closeToTray: true,
    minimizeToTray: false,
    launchAtStartup: false,
    spellcheck: true,
  },
  windowBounds: {
    width: 1280,
    height: 820,
  },
};

class ConfigStore {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'myzap-config.json');
    this.data = this.#load();
  }

  #load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
          ...structuredClone(DEFAULT_CONFIG),
          ...parsed,
          settings: {
            ...DEFAULT_CONFIG.settings,
            ...(parsed.settings || {}),
          },
          windowBounds: {
            ...DEFAULT_CONFIG.windowBounds,
            ...(parsed.windowBounds || {}),
          },
          instances: Array.isArray(parsed.instances)
            ? parsed.instances
            : structuredClone(DEFAULT_CONFIG.instances),
        };
      }
    } catch (err) {
      console.error('[ConfigStore] Failed to load config, using defaults:', err);
    }
    const initial = structuredClone(DEFAULT_CONFIG);
    this.#save(initial);
    return initial;
  }

  #save(data = this.data) {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.error('[ConfigStore] Failed to save config:', err);
    }
  }

  getAll() {
    return this.data;
  }

  getInstances() {
    return this.data.instances;
  }

  getInstance(id) {
    return this.data.instances.find((inst) => inst.id === id) || null;
  }

  getActiveInstanceId() {
    return this.data.activeInstanceId;
  }

  setActiveInstanceId(id) {
    this.data.activeInstanceId = id;
    this.#save();
  }

  addInstance(instance) {
    this.data.instances.push(instance);
    this.#save();
    return instance;
  }

  updateInstance(id, patch) {
    const idx = this.data.instances.findIndex((inst) => inst.id === id);
    if (idx === -1) return null;
    this.data.instances[idx] = { ...this.data.instances[idx], ...patch };
    this.#save();
    return this.data.instances[idx];
  }

  removeInstance(id) {
    this.data.instances = this.data.instances.filter((inst) => inst.id !== id);
    if (this.data.activeInstanceId === id) {
      const next = this.data.instances.find((inst) => inst.enabled);
      this.data.activeInstanceId = next ? next.id : null;
    }
    this.#save();
  }

  reorderInstances(orderedIds) {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return this.data.instances;
    }
    const byId = new Map(this.data.instances.map((inst) => [inst.id, inst]));
    const next = [];
    for (const id of orderedIds) {
      const inst = byId.get(id);
      if (inst) {
        next.push(inst);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      next.push(remaining);
    }
    this.data.instances = next;
    this.#save();
    return this.data.instances;
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    this.#save();
    return this.data.settings;
  }

  getWindowBounds() {
    return this.data.windowBounds;
  }

  setWindowBounds(bounds) {
    this.data.windowBounds = bounds;
    this.#save();
  }
}

module.exports = { ConfigStore };
