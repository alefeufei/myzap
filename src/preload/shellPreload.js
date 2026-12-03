const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('myzap', {
  getState: () => ipcRenderer.invoke('app:get-state'),
  switchInstance: (id) => ipcRenderer.invoke('instance:switch', id),
  addInstance: (payload) => ipcRenderer.invoke('instance:add', payload),
  updateInstance: (id, patch) => ipcRenderer.invoke('instance:update', id, patch),
  removeInstance: (id) => ipcRenderer.invoke('instance:remove', id),
  reorderInstances: (orderedIds) => ipcRenderer.invoke('instance:reorder', orderedIds),
  reloadInstance: (id) => ipcRenderer.invoke('instance:reload', id),
  clearInstanceSession: (id) => ipcRenderer.invoke('instance:clear-session', id),
  openInstanceDevTools: (id) => ipcRenderer.invoke('instance:devtools', id),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  setModalOpen: (isOpen) => ipcRenderer.invoke('ui:set-modal-open', isOpen),
  setSidebarWidth: (width) => ipcRenderer.invoke('ui:set-sidebar-width', width),
  onStateUpdated: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('app:state-updated', handler);
    return () => ipcRenderer.removeListener('app:state-updated', handler);
  },
});
