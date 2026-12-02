const SERVICE_ICONS = {
  whatsapp: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.38 1.47.29.15.46.12.63-.07.17-.19.73-.85.93-1.14.19-.29.39-.24.65-.14.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38z"/></svg>`,
  discord: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.27 18.27 0 0 0-5.46 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.07 0a.08.08 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z"/></svg>`,
  telegram: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>`,
};

let appState = null;
let selectedServiceType = 'whatsapp';
let editingInstanceId = null;

const sidebarEl = document.getElementById('sidebar');
const instanceListEl = document.getElementById('instance-list');
const emptyStateEl = document.getElementById('empty-state');

const addDialog = document.getElementById('add-dialog');
const addForm = document.getElementById('add-form');
const servicePickerEl = document.getElementById('service-picker');
const addNameInput = document.getElementById('add-name');
const addUrlInput = document.getElementById('add-url');

const editDialog = document.getElementById('edit-dialog');
const editForm = document.getElementById('edit-form');
const editNameInput = document.getElementById('edit-name');
const editEnabledInput = document.getElementById('edit-enabled');
const editMutedInput = document.getElementById('edit-muted');

const confirmDeleteDialog = document.getElementById('confirm-delete-dialog');
const confirmDeleteMsg = document.getElementById('confirm-delete-msg');

const settingsDialog = document.getElementById('settings-dialog');
const settingsForm = document.getElementById('settings-form');

function applyTheme(theme) {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

function getServiceColor(serviceType) {
  const svc = appState?.services?.find((s) => s.id === serviceType);
  return svc ? svc.color : '#5865F2';
}

function getServiceName(serviceType) {
  const svc = appState?.services?.find((s) => s.id === serviceType);
  return svc ? svc.name : serviceType;
}

function renderState(state) {
  appState = state;
  applyTheme(state.settings.theme);

  sidebarEl.classList.toggle('collapsed', Boolean(state.settings.sidebarCollapsed));

  const hasActiveEnabled = state.instances.some(
    (i) => i.id === state.activeInstanceId && i.enabled
  );
  emptyStateEl.style.display = hasActiveEnabled ? 'none' : 'grid';

  instanceListEl.innerHTML = '';
  state.instances.forEach((inst, index) => {
    const color = getServiceColor(inst.serviceType);
    const item = document.createElement('div');
    item.className = 'instance-item';
    if (inst.id === state.activeInstanceId) item.classList.add('active');
    if (!inst.enabled) item.classList.add('disabled');
    item.style.setProperty('--service-color', color);
    item.title = `${inst.name} (${getServiceName(inst.serviceType)})`;

    const avatar = document.createElement('div');
    avatar.className = 'service-avatar';
    avatar.innerHTML = SERVICE_ICONS[inst.serviceType] || '';

    if (inst.unreadCount > 0 && !inst.muted) {
      const badge = document.createElement('span');
      badge.className = 'unread-badge';
      badge.textContent = inst.unreadCount > 99 ? '99+' : String(inst.unreadCount);
      avatar.appendChild(badge);
    }

    const meta = document.createElement('div');
    meta.className = 'instance-meta';

    const nameEl = document.createElement('span');
    nameEl.className = 'instance-name';
    nameEl.textContent = inst.name;

    const statusEl = document.createElement('span');
    statusEl.className = 'instance-status';
    if (!inst.enabled) {
      statusEl.textContent = 'Pausada';
    } else if (inst.lastError) {
      statusEl.textContent = 'Erro ao carregar';
    } else if (inst.isLoading) {
      statusEl.textContent = 'Carregando...';
    } else if (inst.muted) {
      statusEl.textContent = 'Silenciada';
    } else {
      statusEl.textContent = `Ctrl+${index + 1 <= 9 ? index + 1 : '•'} • ${getServiceName(inst.serviceType)}`;
    }

    meta.append(nameEl, statusEl);

    const manageBtn = document.createElement('button');
    manageBtn.type = 'button';
    manageBtn.className = 'instance-manage-btn';
    manageBtn.title = 'Configurar instância';
    manageBtn.setAttribute('aria-label', `Configurar ${inst.name}`);
    manageBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`;
    manageBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditDialog(inst);
    });

    item.append(avatar, meta, manageBtn);
    item.addEventListener('click', () => {
      if (inst.enabled) {
        window.myzap.switchInstance(inst.id);
      } else {
        openEditDialog(inst);
      }
    });

    instanceListEl.appendChild(item);
  });
}

function openModal(dialog) {
  window.myzap.setModalOpen(true);
  dialog.showModal();
}

function setupModalLifecycle(dialog, onClose) {
  dialog.addEventListener('close', () => {
    const returnValue = dialog.returnValue;
    dialog.returnValue = '';
    const anyOtherOpen = document.querySelector('dialog[open]');
    if (!anyOtherOpen) {
      window.myzap.setModalOpen(false);
    }
    if (onClose) onClose(returnValue);
  });
}

function renderServicePicker() {
  servicePickerEl.innerHTML = '';
  for (const svc of appState.services) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'service-option';
    if (svc.id === selectedServiceType) btn.classList.add('selected');
    btn.style.setProperty('--service-color', svc.color);
    btn.innerHTML = `
      <span class="service-avatar" style="background:${svc.color}">${SERVICE_ICONS[svc.id] || ''}</span>
      <span>${svc.name}</span>
    `;
    btn.addEventListener('click', () => {
      selectedServiceType = svc.id;
      addNameInput.placeholder = `Ex: ${svc.name} Trabalho`;
      renderServicePicker();
    });
    servicePickerEl.appendChild(btn);
  }
}

function openAddDialog() {
  selectedServiceType = 'whatsapp';
  addNameInput.value = '';
  addUrlInput.value = '';
  addNameInput.placeholder = 'Ex: WhatsApp Trabalho';
  renderServicePicker();
  openModal(addDialog);
}

function openEditDialog(inst) {
  editingInstanceId = inst.id;
  editNameInput.value = inst.name;
  editEnabledInput.checked = Boolean(inst.enabled);
  editMutedInput.checked = Boolean(inst.muted);
  openModal(editDialog);
}

function openSettingsDialog() {
  const s = appState.settings;
  document.getElementById('setting-theme').value = s.theme || 'system';
  document.getElementById('setting-close-tray').checked = Boolean(s.closeToTray);
  document.getElementById('setting-minimize-tray').checked = Boolean(s.minimizeToTray);
  document.getElementById('setting-startup').checked = Boolean(s.launchAtStartup);
  document.getElementById('setting-spellcheck').checked = Boolean(s.spellcheck);
  openModal(settingsDialog);
}

// Modal close handlers
setupModalLifecycle(addDialog, async (val) => {
  if (val === 'confirm' && addNameInput.value.trim()) {
    await window.myzap.addInstance({
      serviceType: selectedServiceType,
      name: addNameInput.value.trim(),
      customUrl: addUrlInput.value.trim(),
    });
  }
});

setupModalLifecycle(editDialog, async (val) => {
  if (val === 'confirm' && editingInstanceId) {
    await window.myzap.updateInstance(editingInstanceId, {
      name: editNameInput.value.trim() || 'Instância',
      enabled: editEnabledInput.checked,
      muted: editMutedInput.checked,
    });
  }
});

setupModalLifecycle(confirmDeleteDialog, async (val) => {
  if (val === 'delete' && editingInstanceId) {
    await window.myzap.removeInstance(editingInstanceId);
    editingInstanceId = null;
  }
});

setupModalLifecycle(settingsDialog, async (val) => {
  if (val === 'confirm') {
    await window.myzap.updateSettings({
      theme: document.getElementById('setting-theme').value,
      closeToTray: document.getElementById('setting-close-tray').checked,
      minimizeToTray: document.getElementById('setting-minimize-tray').checked,
      launchAtStartup: document.getElementById('setting-startup').checked,
      spellcheck: document.getElementById('setting-spellcheck').checked,
    });
  }
});

// Buttons
document.getElementById('add-instance-btn').addEventListener('click', openAddDialog);
document.getElementById('empty-add-btn').addEventListener('click', openAddDialog);
document.getElementById('settings-btn').addEventListener('click', openSettingsDialog);

document.getElementById('toggle-sidebar-btn').addEventListener('click', async () => {
  const nextCollapsed = !appState.settings.sidebarCollapsed;
  await window.myzap.updateSettings({ sidebarCollapsed: nextCollapsed });
});

document.getElementById('edit-reload-btn').addEventListener('click', async () => {
  if (!editingInstanceId) return;
  await window.myzap.reloadInstance(editingInstanceId);
  editDialog.close('cancel');
});

document.getElementById('edit-devtools-btn').addEventListener('click', async () => {
  if (!editingInstanceId) return;
  await window.myzap.openInstanceDevTools(editingInstanceId);
});

document.getElementById('edit-clear-btn').addEventListener('click', async () => {
  if (!editingInstanceId) return;
  await window.myzap.clearInstanceSession(editingInstanceId);
  editDialog.close('cancel');
});

document.getElementById('edit-delete-btn').addEventListener('click', () => {
  if (!editingInstanceId) return;
  const inst = appState.instances.find((i) => i.id === editingInstanceId);
  confirmDeleteMsg.textContent = `Tem certeza que deseja excluir "${inst ? inst.name : 'esta instância'}"?`;
  editDialog.close('cancel');
  openModal(confirmDeleteDialog);
});

// Fallback for browsers without closedby="any"
if (!('closedBy' in HTMLDialogElement.prototype)) {
  for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) dlg.close('cancel');
    });
  }
}

// Init
(async function init() {
  window.myzap.onStateUpdated(renderState);
  const initial = await window.myzap.getState();
  renderState(initial);
})();
