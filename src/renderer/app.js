const SERVICE_ICONS = {
  whatsapp: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.38 1.47.29.15.46.12.63-.07.17-.19.73-.85.93-1.14.19-.29.39-.24.65-.14.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38z"/></svg>`,
  discord: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.27 18.27 0 0 0-5.46 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.07 0a.08.08 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z"/></svg>`,
  telegram: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>`,
};

let appState = null;
let selectedServiceType = 'whatsapp';
let editingInstanceId = null;
let activeDrag = null;
let pendingState = null;
let suppressNextClick = false;
let liveRegionTimer = null;

const sidebarEl = document.getElementById('sidebar');
const instanceListEl = document.getElementById('instance-list');
const reorderLiveRegion = document.getElementById('reorder-live-region');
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
  if (activeDrag && activeDrag.dragging) {
    pendingState = state;
    return;
  }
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
    item.dataset.instanceId = inst.id;
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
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
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      if (inst.enabled) {
        window.myzap.switchInstance(inst.id);
      } else {
        openEditDialog(inst);
      }
    });

    item.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        moveInstanceByKeyboard(item, e.key === 'ArrowUp' ? -1 : 1);
      } else if ((e.key === 'Enter' || e.key === ' ') && e.target === item) {
        e.preventDefault();
        item.click();
      }
    });

    item.addEventListener('pointerdown', (e) => startItemPointerDown(e, item));

    instanceListEl.appendChild(item);
  });
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function announceReorder(text) {
  if (!reorderLiveRegion) return;
  reorderLiveRegion.textContent = '';
  clearTimeout(liveRegionTimer);
  liveRegionTimer = setTimeout(() => {
    reorderLiveRegion.textContent = text;
  }, 50);
}

function moveDomNode(container, item, referenceNode) {
  if ('moveBefore' in Element.prototype) {
    container.moveBefore(item, referenceNode);
  } else if (referenceNode) {
    referenceNode.before(item);
  } else {
    container.append(item);
  }
}

function getListItems() {
  return [...instanceListEl.querySelectorAll('.instance-item')];
}

function animateFlip(items, beforeRects, releasedItem, releasedStartRect, onItemFinish) {
  if (prefersReducedMotion()) {
    if (onItemFinish) onItemFinish();
    return;
  }

  for (const el of items) {
    const startRect = el === releasedItem && releasedStartRect
      ? releasedStartRect
      : beforeRects.get(el);
    if (!startRect) continue;

    el.getAnimations().forEach((a) => a.finish());
    const endRect = el.getBoundingClientRect();
    const dx = startRect.left - endRect.left;
    const dy = startRect.top - endRect.top;

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
      if (el === releasedItem && onItemFinish) onItemFinish();
      continue;
    }

    const anim = el.animate(
      [
        { translate: `${dx}px ${dy}px` },
        { translate: '0px 0px' },
      ],
      { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    );

    if (el === releasedItem && onItemFinish) {
      anim.addEventListener('finish', onItemFinish, { once: true });
      anim.addEventListener('cancel', onItemFinish, { once: true });
    }
  }
}

async function persistCurrentDomOrder() {
  const orderedIds = getListItems().map((el) => el.dataset.instanceId).filter(Boolean);
  if (orderedIds.length) {
    await window.myzap.reorderInstances(orderedIds);
  }
}

async function moveInstanceByKeyboard(item, delta) {
  const items = getListItems();
  const idx = items.indexOf(item);
  const nextIdx = idx + delta;
  if (idx === -1 || nextIdx < 0 || nextIdx >= items.length) return;

  const beforeRects = new Map(items.map((el) => [el, el.getBoundingClientRect()]));
  const referenceNode = delta < 0 ? items[nextIdx] : items[nextIdx].nextElementSibling;
  moveDomNode(instanceListEl, item, referenceNode);
  item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  item.focus({ preventScroll: true });

  animateFlip(items, beforeRects, null, null, null);
  const name = item.querySelector('.instance-name')?.textContent || 'Instância';
  announceReorder(`${name} movida para a posição ${nextIdx + 1} de ${items.length}.`);
  await persistCurrentDomOrder();
}

function clearDropMarker() {
  delete instanceListEl.dataset.drop;
  instanceListEl.style.removeProperty('--drop-x');
  instanceListEl.style.removeProperty('--drop-y');
  instanceListEl.style.removeProperty('--drop-w');
  instanceListEl.style.removeProperty('--drop-h');
}

function computeDropTarget(draggedItem, clientY) {
  const listRect = instanceListEl.getBoundingClientRect();
  const clampedClientY = Math.max(listRect.top, Math.min(listRect.bottom, clientY));
  const pointerYInList = clampedClientY - listRect.top + instanceListEl.scrollTop - instanceListEl.clientTop;

  const items = getListItems();
  let targetBefore = null;
  for (const child of items) {
    const midpoint = child.offsetTop + child.offsetHeight / 2;
    if (pointerYInList < midpoint) {
      targetBefore = child;
      break;
    }
  }

  const isNoOp = targetBefore === draggedItem || targetBefore === draggedItem.nextElementSibling;
  if (isNoOp) {
    clearDropMarker();
    return { targetBefore: draggedItem, isNoOp: true };
  }

  let markerY;
  let refRect;
  if (targetBefore) {
    const prev = targetBefore.previousElementSibling;
    const nextRect = targetBefore.getBoundingClientRect();
    refRect = nextRect;
    if (prev) {
      const prevRect = prev.getBoundingClientRect();
      markerY = (prevRect.bottom + nextRect.top) / 2;
    } else {
      markerY = nextRect.top - 2;
    }
  } else {
    const last = items[items.length - 1];
    refRect = last.getBoundingClientRect();
    markerY = refRect.bottom + 2;
  }

  instanceListEl.dataset.drop = 'true';
  instanceListEl.style.setProperty('--drop-x', `${refRect.left}px`);
  instanceListEl.style.setProperty('--drop-y', `${markerY}px`);
  instanceListEl.style.setProperty('--drop-w', `${refRect.width}px`);
  instanceListEl.style.setProperty('--drop-h', '2px');

  return { targetBefore, isNoOp: false };
}

function startItemPointerDown(e, item) {
  if (e.button !== 0) return;
  if (e.target.closest('.instance-manage-btn')) return;
  if (activeDrag) return;

  item.getAnimations().forEach((a) => a.finish());

  activeDrag = {
    pointerId: e.pointerId,
    item,
    startX: e.clientX,
    startY: e.clientY,
    lastClientY: e.clientY,
    startScrollTop: instanceListEl.scrollTop,
    dragging: false,
    targetBefore: item,
    isNoOp: true,
    rafId: 0,
    lastFrameTime: 0,
    dragToken: Symbol('drag'),
  };
  item._dragToken = activeDrag.dragToken;
}

function stopAutoScroll(drag) {
  if (drag && drag.rafId) {
    cancelAnimationFrame(drag.rafId);
    drag.rafId = 0;
  }
}

function startAutoScroll(drag) {
  const step = (now) => {
    if (!activeDrag || activeDrag !== drag || !drag.dragging) return;
    const dt = drag.lastFrameTime ? Math.min(now - drag.lastFrameTime, 50) : 16;
    drag.lastFrameTime = now;

    const listRect = instanceListEl.getBoundingClientRect();
    const itemHeight = drag.item.offsetHeight || 48;
    const edgeZone = Math.min(itemHeight, listRect.height / 3);
    let speed = 0;

    if (drag.lastClientY < listRect.top + edgeZone) {
      const dist = listRect.top + edgeZone - drag.lastClientY;
      speed = -Math.min(18, (dist / edgeZone) * 10);
    } else if (drag.lastClientY > listRect.bottom - edgeZone) {
      const dist = drag.lastClientY - (listRect.bottom - edgeZone);
      speed = Math.min(18, (dist / edgeZone) * 10);
    }

    if (speed !== 0) {
      const prevScroll = instanceListEl.scrollTop;
      instanceListEl.scrollTop += speed * (dt / 16);
      if (instanceListEl.scrollTop !== prevScroll) {
        const scrollDelta = instanceListEl.scrollTop - drag.startScrollTop;
        drag.item.style.translate = `0px ${drag.lastClientY - drag.startY + scrollDelta}px`;
        const drop = computeDropTarget(drag.item, drag.lastClientY);
        drag.targetBefore = drop.targetBefore;
        drag.isNoOp = drop.isNoOp;
      }
    }

    drag.rafId = requestAnimationFrame(step);
  };
  drag.rafId = requestAnimationFrame(step);
}

function cleanupDragClasses(item, token) {
  if (item._dragToken !== token) return;
  item.classList.remove('is-dragging');
  item.style.removeProperty('translate');
}

function finishDrag(commit) {
  const drag = activeDrag;
  if (!drag) return;
  activeDrag = null;
  stopAutoScroll(drag);

  if (!drag.dragging) {
    return;
  }

  setTimeout(() => {
    suppressNextClick = false;
  }, 0);

  const { item, targetBefore, isNoOp, pointerId, dragToken } = drag;
  document.documentElement.classList.remove('is-dragging-list');
  clearDropMarker();

  if (item.hasPointerCapture(pointerId)) {
    item.releasePointerCapture(pointerId);
  }

  const items = getListItems();
  const isMoved = commit && !isNoOp && targetBefore !== item && targetBefore !== item.nextElementSibling;

  if (isMoved) {
    const beforeRects = new Map(items.map((el) => [el, el.getBoundingClientRect()]));
    const releasedRect = item.getBoundingClientRect();
    item.style.removeProperty('translate');
    item.getAnimations().forEach((a) => a.finish());

    moveDomNode(instanceListEl, item, targetBefore);
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    animateFlip(items, beforeRects, item, releasedRect, () => {
      cleanupDragClasses(item, dragToken);
    });

    const newIdx = getListItems().indexOf(item);
    const name = item.querySelector('.instance-name')?.textContent || 'Instância';
    announceReorder(`${name} movida para a posição ${newIdx + 1} de ${items.length}.`);
    persistCurrentDomOrder();
  } else {
    const currentRect = item.getBoundingClientRect();
    item.style.removeProperty('translate');
    item.getAnimations().forEach((a) => a.finish());
    animateFlip([item], new Map([[item, currentRect]]), item, currentRect, () => {
      cleanupDragClasses(item, dragToken);
    });
    if (!commit) {
      announceReorder('Reordenação cancelada.');
    }
  }

  if (pendingState) {
    const nextState = pendingState;
    pendingState = null;
    renderState(nextState);
  }
}

document.addEventListener('pointermove', (e) => {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  const drag = activeDrag;
  drag.lastClientY = e.clientY;

  if (!drag.dragging) {
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist < 5) return;

    drag.dragging = true;
    suppressNextClick = true;
    document.documentElement.classList.add('is-dragging-list');
    drag.item.classList.add('is-dragging');
    try {
      drag.item.setPointerCapture(drag.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    startAutoScroll(drag);
  }

  const scrollDelta = instanceListEl.scrollTop - drag.startScrollTop;
  drag.item.style.translate = `0px ${e.clientY - drag.startY + scrollDelta}px`;
  const drop = computeDropTarget(drag.item, e.clientY);
  drag.targetBefore = drop.targetBefore;
  drag.isNoOp = drop.isNoOp;
});

document.addEventListener('pointerup', (e) => {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  finishDrag(true);
});

document.addEventListener('pointercancel', (e) => {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  finishDrag(false);
});

document.addEventListener('lostpointercapture', (e) => {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  if (activeDrag.dragging) {
    finishDrag(true);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeDrag && activeDrag.dragging) {
    e.preventDefault();
    finishDrag(false);
  }
});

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
