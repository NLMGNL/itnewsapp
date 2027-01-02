'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (arg) => ipcRenderer.invoke(ch, arg);

contextBridge.exposeInMainWorld('api', {
  mac: process.platform === 'darwin',
  state: call('state'),
  list: call('list'),
  open: call('article:open'),
  full: call('article:full'),
  browse: call('article:browse'),
  addSource: call('source:add'),
  setCategory: call('source:category'),
  removeSource: call('source:remove'),
  orderCategories: call('category:order'),
  removeCategory: call('category:remove'),
  setLanguage: call('language'),
  setGlass: call('glass'),
  saveBreaking: call('breaking:save'),
  refresh: call('refresh'),
  updateCheck: call('update:check'),
  updateInstall: call('update:install'),
  onRefreshed: (cb) => ipcRenderer.on('refreshed', (_e, d) => cb(d)),
  onUpdateFound: (cb) => ipcRenderer.on('update:found', (_e, d) => cb(d)),
  onUpdateProgress: (cb) => ipcRenderer.on('update:progress', (_e, d) => cb(d)),
});
