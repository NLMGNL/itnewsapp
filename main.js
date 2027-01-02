'use strict';
const { app, BrowserWindow, ipcMain, Menu, nativeTheme, net, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Db } = require('./lib/db');
const feeds = require('./lib/feeds');
const reader = require('./lib/reader');
const updater = require('./lib/updater');
const { LANGUAGES, translate } = require('./renderer/i18n');

const PAGE = path.join(__dirname, 'renderer', 'index.html');
const SHORT = 1500; // staat er minder tekst in de feed, dan halen we het hele artikel op
const PARALLEL = 6;
const MAC = process.platform === 'darwin';

app.setName('News & Update App');
// De map houdt de oude naam van de app, zodat bronnen en artikelen van eerdere versies bewaard blijven.
app.setPath('userData', process.env.ITNEWS_DATA || path.join(app.getPath('appData'), 'IT News App'));

let win = null;
let db = null;
let refreshing = null;
let update = null;

const fetchImpl = (url, opts) => net.fetch(url, opts);
const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };

/* ---- nieuws ophalen ---- */

async function refreshAll() {
  const queue = db.sources();
  const result = { added: 0, failed: 0, sources: queue.length, at: Date.now() };
  const worker = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        const feed = await feeds.loadFeed(s.feed_url, fetchImpl);
        // de bron kan intussen verwijderd zijn
        if (!db.hasFeed(s.feed_url)) continue;
        result.added += db.saveArticles(s.id, feed.items);
        db.setResult(s.id, null);
      } catch (err) {
        result.failed++;
        db.setResult(s.id, err.message);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  send('refreshed', result);
  return result;
}

function refresh() {
  if (!refreshing) refreshing = refreshAll().finally(() => { refreshing = null; });
  return refreshing;
}

/* ---- opdrachten vanuit het venster ---- */

// Fouten gaan als { error } terug, zodat het venster de melding kan tonen.
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, arg) => {
    if (event.senderFrame?.url.split('#')[0] !== pathToFileURL(PAGE).href) return { error: 'Geweigerd.' };
    try { return (await fn(arg)) ?? {}; } catch (err) { return { error: err.message }; }
  });
}

/** De gekozen taal. Zonder keuze: Nederlands voor wie de app al gebruikte, anders de taal van de Mac. */
function language() {
  const chosen = db.settings().language;
  if (chosen in LANGUAGES) return chosen;
  if (db.sources().length) return 'nl';
  const system = app.getPreferredSystemLanguages().map((l) => l.slice(0, 2).toLowerCase());
  return system.find((l) => l in LANGUAGES) || 'en';
}

const state = () => {
  const sources = db.sources();
  return {
    version: app.getVersion(),
    sources,
    categories: db.categories(),
    settings: db.settings(),
    language: language(),
    lastFetched: Math.max(0, ...sources.map((s) => s.last_fetched || 0)),
  };
};

handle('state', state);
handle('list', (o) => db.list(o));

handle('article:open', (id) => {
  const a = db.article(id);
  if (!a) throw new Error('e-gone');
  db.markRead(id);
  const needsFull = !a.full_blocks && Boolean(a.url) && reader.length(a.blocks) < SHORT;
  return { id: a.id, title: a.title, source: a.source, category: a.category, published: a.published, hasUrl: Boolean(a.url), blocks: a.full_blocks || a.blocks, needsFull };
});

handle('article:full', async (id) => {
  const a = db.article(id);
  const blocks = a && a.url ? await reader.readFull(a, fetchImpl) : null;
  if (blocks) db.saveFull(id, blocks);
  return { blocks };
});

handle('article:browse', async (id) => {
  const a = db.article(id);
  if (a && a.url && /^https?:\/\//i.test(a.url)) await shell.openExternal(a.url);
});

handle('source:add', async ({ url, category }) => {
  db.categoryName(category); // eerst controleren, dan pas ophalen
  const found = await feeds.discover(url, fetchImpl);
  const id = db.addSource({ url: found.url, feedUrl: found.feedUrl, title: found.feed.title || new URL(found.url).hostname, category });
  const added = db.saveArticles(id, found.feed.items);
  db.setResult(id, null);
  return { added };
});

handle('source:category', ({ id, category }) => db.setCategory(id, category));
handle('source:remove', (id) => db.removeSource(id));
handle('category:order', (names) => db.orderCategories(names));
handle('category:remove', ({ name, moveTo }) => db.removeCategory(name, moveTo));
handle('language', (code) => {
  if (!(code in LANGUAGES)) return;
  db.set('language', code);
  buildMenu();
});
handle('glass', (o) => { db.saveGlass(o); applyGlass(); });
handle('breaking:save', (o) => db.saveBreaking(o));
handle('refresh', refresh);

handle('update:check', async () => {
  update = await updater.check(app.getVersion(), process.arch, fetchImpl);
  return { ...update, current: app.getVersion() };
});

handle('update:install', async () => {
  if (!update || !update.available) throw new Error('e-noupdate');
  const file = await updater.download(update, app.getPath('downloads'), fetchImpl, (pct) => send('update:progress', pct));
  const failed = await shell.openPath(file);
  if (failed) throw new Error(`e-open:${failed}`);
  // De app moet dicht zijn om vervangen te kunnen worden.
  setTimeout(() => app.quit(), 1500);
});

/* ---- venster en menu ---- */

/** Het venster zelf is altijd doorzichtig; style.css bepaalt hoeveel je daarvan ziet. Alleen het matglas komt van macOS. */
function applyGlass() {
  if (!MAC || !win) return;
  const { style, amount } = db.settings().glass;
  const matte = amount > 0 && (style === 'B' || style === 'D');
  win.setVibrancy(matte ? 'under-window' : null);
  // Zonder dicht vlak zou elke letter een eigen schaduw op het bureaublad werpen.
  win.setHasShadow(matte || amount === 0);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1100, height: 820, minWidth: 880, minHeight: 520,
    title: app.name,
    ...(MAC ? { transparent: true, backgroundColor: '#00000000', visualEffectState: 'active' } : { backgroundColor: '#000000' }),
    titleBarStyle: MAC ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 15 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
  applyGlass();
  win.loadFile(PAGE);
}

function buildMenu() {
  const lang = language();
  // In een menu moet & dubbel: een enkele & markeert een sneltoets.
  const t = (key) => translate(lang, key, app.name).replace(/&/g, '&&');
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name.replace(/&/g, '&&'), submenu: [
      { role: 'about', label: t('mAbout') }, { type: 'separator' },
      { role: 'hide', label: t('mHide') }, { role: 'hideOthers', label: t('mHideOthers') }, { role: 'unhide', label: t('mShowAll') }, { type: 'separator' },
      { role: 'quit', label: t('mQuit') },
    ] },
    { label: t('mEdit'), submenu: [
      { role: 'undo', label: t('mUndo') }, { role: 'redo', label: t('mRedo') }, { type: 'separator' },
      { role: 'cut', label: t('mCut') }, { role: 'copy', label: t('mCopy') }, { role: 'paste', label: t('mPaste') }, { role: 'selectAll', label: t('mSelectAll') },
    ] },
    { label: t('mNews'), submenu: [{ label: t('refresh'), accelerator: 'CmdOrCtrl+R', click: () => refresh() }] },
    { label: t('mWindow'), submenu: [{ role: 'minimize', label: t('mMinimize') }, { role: 'togglefullscreen', label: t('mFullscreen') }, { role: 'close', label: t('mClose') }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } else createWindow(); });
  app.on('activate', () => { if (!win && db) createWindow(); });
  app.on('window-all-closed', () => { if (!MAC) app.quit(); });

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    db = new Db(path.join(app.getPath('userData'), 'nieuws.db'));
    nativeTheme.themeSource = 'dark'; // donker matglas, ook als de Mac licht staat
    buildMenu();
    createWindow();
    win.webContents.once('did-finish-load', async () => {
      if (db.sources().length) refresh();
      if (!app.isPackaged) return;
      try {
        update = await updater.check(app.getVersion(), process.arch, fetchImpl);
        if (update.available) send('update:found', { version: update.version });
      } catch (_) { /* stil: de knop Updates meldt fouten wel */ }
    });
  });
}
