'use strict';
const $ = (id) => document.getElementById(id);
const ROW = 44; // hoogte van .row

let st = { sources: [], categories: [], settings: { breakingCategories: [], breakingHours: 6, glass: { style: 'D', amount: 0 } }, language: 'en', lastFetched: 0 };
let view = { type: 'all' }; // all | breaking | category | sources
let page = 0;
let total = 0;
let ids = [];
let article = null;
let artPage = 0;
let artPages = 1;
let busy = false;
let listCall = 0;
let newVersion = '';
let artNote = ''; // sleutel van de tekst onder het artikel

const t = (key, v) => translate(st.language, key, v);
const locale = () => LANGUAGES[st.language].locale;

function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

async function ask(promise) {
  const r = await promise;
  if (r.error) throw new Error(r.error);
  return r;
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (err) { toast(translateError(st.language, err.message)); } };

const time = (d) => new Date(d).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const when = (d) => (sameDay(d, Date.now()) ? time(d) : new Date(d).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' }));

/* ---- kader: tabbladen, status ---- */

const sameView = (a, b) => a.type === b.type && a.category === b.category;
const viewName = (v) => (v.type === 'category' ? v.category : t(v.type));

function go(v) {
  view = v;
  page = 0;
  article = null;
  $('search').value = '';
  render();
}

function renderTabs() {
  const tab = (v, label, cls = '') => {
    const b = el('button', { textContent: label, className: cls, onclick: () => go(v) });
    if (sameView(v, view)) b.setAttribute('aria-current', 'page');
    if (v.type === 'category') makeDraggable(b, v.category);
    return b;
  };
  $('tabs').replaceChildren(
    tab({ type: 'breaking' }, t('breaking'), 'brk'),
    tab({ type: 'all' }, t('all')),
    ...st.categories.map((c) => tab({ type: 'category', category: c }, c)),
    tab({ type: 'sources' }, `${t('sources')} (${st.sources.length})`, 'last'),
  );
}

function renderStatus() {
  const failed = st.sources.filter((s) => s.last_error).length;
  const p = $('status');
  p.className = 'pill' + (busy ? ' busy' : failed ? ' bad' : '');
  p.textContent = busy ? t('fetching')
    : failed ? t('notReached', failed)
      : st.lastFetched ? t('updatedAt', when(st.lastFetched)) : '';
  $('refresh').disabled = busy || !st.sources.length;
  $('update').textContent = newVersion ? t('updateTo', newVersion) : t('updates');
}

async function loadState() {
  st = await ask(api.state());
  if (view.type === 'category' && !st.categories.includes(view.category)) view = { type: 'all' };
  $('cats').replaceChildren(...st.categories.map((c) => el('option', { value: c })));
}

async function render() {
  renderTabs();
  renderStatus();
  const isSources = view.type === 'sources';
  $('heading').textContent = viewName(view);
  $('search').hidden = isSources || Boolean(article);
  $('choose').hidden = view.type !== 'breaking' || Boolean(article);
  $('manage').hidden = !st.categories.length || Boolean(article);
  $('listView').hidden = isSources || Boolean(article);
  $('sourcesView').hidden = !isSources || Boolean(article);
  $('articleView').hidden = !article;
  if (article) layoutArticle();
  else if (isSources) renderSources();
  else await renderList();
}

/* ---- overzicht ---- */

function emptyState() {
  if ($('search').value.trim()) return [t('noResults')];
  if (!st.sources.length) return [t('emptyStart'), t('addSource'), () => openSource()];
  if (view.type === 'breaking') {
    return st.settings.breakingCategories.length
      ? [t('emptyBreaking', t('hours', st.settings.breakingHours))]
      : [t('emptyChoose'), t('chooseCats'), openBreaking];
  }
  return [t('emptyAll')];
}

async function renderList() {
  const call = ++listCall;
  $('banner').textContent = view.type === 'all' ? t('bannerAll') : view.type === 'breaking' ? t('bannerBreaking') : view.category;
  $('empty').hidden = true;
  const size = Math.max(1, Math.floor($('rows').clientHeight / ROW));
  const get = () => ask(api.list({ view, q: $('search').value, offset: page * size, limit: size }));
  let r = await get();
  const pages = Math.max(1, Math.ceil(r.total / size));
  if (page >= pages) { page = pages - 1; r = await get(); }
  if (call !== listCall) return; // er is intussen iets anders gevraagd
  total = r.total;
  ids = r.items.map((a) => a.id);
  $('rows').replaceChildren(...r.items.map((a) => el('button', {
    className: `row${a.read ? ' read' : ''}`, title: a.title, onclick: guard(() => openArticle(a.id)),
  },
  el('span', { className: 't', textContent: a.title }), el('span', { className: 'dots' }),
  el('span', { className: 's', textContent: a.source }), el('span', { className: 'w', textContent: when(a.published) }),
  el('span', { className: 'a', textContent: '▶' }))));
  if (!total) {
    const [text, label, action] = emptyState();
    $('empty').replaceChildren(el('span', { textContent: text }));
    if (label) $('empty').append(el('button', { className: 'primary', textContent: label, onclick: action }));
    $('empty').hidden = false;
  }
  $('pageInfo').textContent = total ? `${t('page', `${page + 1}/${pages}`)} - ${t('nArticles', total)}` : t('overview');
  $('prev').disabled = page === 0;
  $('next').disabled = page >= pages - 1;
}

const turn = guard(async (d) => {
  if (article) {
    const n = Math.min(artPages - 1, Math.max(0, artPage + d));
    if (n !== artPage) { artPage = n; layoutArticle(); }
  } else if (!$('listView').hidden && !$(d < 0 ? 'prev' : 'next').disabled) { page += d; await renderList(); }
});

/* ---- artikel ---- */

async function openArticle(id) {
  article = await ask(api.open(id));
  artPage = 0;
  $('artSource').textContent = article.source;
  $('artTitle').textContent = article.title;
  $('artWeb').disabled = !article.hasUrl;
  artNote = article.needsFull ? 'loadingFull' : '';
  showBlocks(article.blocks);
  await render();
  $('artBody').focus();
  if (!article.needsFull) return;
  const r = await api.full(id);
  if (!article || article.id !== id) return;
  artNote = r.blocks ? '' : 'noMore';
  if (r.blocks) showBlocks(r.blocks);
  layoutArticle();
}

function showBlocks(blocks) {
  const list = blocks.length ? blocks : [{ type: 'p', text: t('titleOnly') }];
  $('artBody').replaceChildren(...list.map((b) => el(b.type === 'h' ? 'h3' : 'p', { className: b.type === 'li' ? 'li' : '', textContent: b.text })));
}

function layoutArticle() {
  $('artDate').textContent = new Date(article.published).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  $('artNote').textContent = artNote ? t(artNote) : '';
  const body = $('artBody');
  const clip = $('artClip');
  const width = clip.clientWidth;
  body.style.columnWidth = `${width}px`;
  const step = width + 40; // column-gap
  artPages = Math.max(1, Math.round((body.scrollWidth + 40) / step));
  artPage = Math.min(artPage, artPages - 1);
  clip.scrollLeft = 0;
  body.style.transform = `translateX(${-artPage * step}px)`;
  $('artPage').textContent = t('page', `${artPage + 1}/${artPages}`);
  $('artPrev').disabled = artPage === 0;
  $('artNext').disabled = artPage >= artPages - 1;
}

const closeArticle = guard(async () => {
  const { id } = article;
  article = null;
  await render();
  const i = ids.indexOf(id);
  if (i >= 0) $('rows').children[i].focus();
});

/* ---- bronnen ---- */

function renderSources() {
  $('noSources').hidden = st.sources.length > 0;
  $('sourceRows').replaceChildren(...st.sources.map((s) => {
    const status = el('td', { className: s.last_error ? 'err' : '' }, el('span', { className: `dot${s.last_error ? ' bad' : ''}` }), t(s.last_error ? 'error' : 'ok'));
    if (s.last_error) status.append(el('small', { textContent: translateError(st.language, s.last_error) }));
    return el('tr', {},
      el('td', {}, el('strong', { textContent: s.title }), el('small', { textContent: s.feed_url, title: s.feed_url })),
      status,
      el('td', {}, el('span', { className: 'tag', textContent: s.category })),
      el('td', { textContent: s.articles }),
      el('td', { textContent: s.last_fetched ? when(s.last_fetched) : '-' }),
      el('td', {},
        el('button', { textContent: t('changeCat'), onclick: () => openSource(s) }),
        el('button', { textContent: t('remove'), onclick: () => confirmRemove(s) })));
  }));
}

let editing = null;
function openSource(source = null) {
  editing = source;
  $('srcHead').textContent = source ? t('catOf', source.title) : t('addSource');
  $('srcUrlRow').hidden = Boolean(source);
  $('srcUrl').value = '';
  $('srcCat').value = source ? source.category : view.type === 'category' ? view.category : '';
  $('srcError').textContent = '';
  $('sourceDialog').showModal();
  $(source ? 'srcCat' : 'srcUrl').focus();
}

async function saveSource(e) {
  e.preventDefault();
  const category = $('srcCat').value.trim();
  const url = $('srcUrl').value.trim();
  const fail = (text) => { $('srcError').textContent = text; };
  if (!editing && !url) return fail(t('needUrl'));
  if (!category) return fail(t('e-category'));
  fail('');
  $('srcSave').disabled = true;
  $('srcSave').textContent = t(editing ? 'saving' : 'checking');
  try {
    const r = await ask(editing ? api.setCategory({ id: editing.id, category }) : api.addSource({ url, category }));
    $('sourceDialog').close();
    await loadState();
    if (!editing) {
      const cat = st.categories.find((c) => c.toLowerCase() === category.toLowerCase());
      toast(t('added', r.added));
      go({ type: 'category', category: cat });
    } else render();
  } catch (err) { fail(translateError(st.language, err.message)); } finally {
    $('srcSave').disabled = false;
    $('srcSave').textContent = t('save');
  }
}

/* ---- meldingsvenster ---- */

let msgAction = null;
function message(head, text, ok = '', action = null) {
  $('msgHead').textContent = head;
  $('msgText').textContent = text;
  $('msgError').textContent = '';
  $('msgChoice').replaceChildren();
  $('msgOk').hidden = !ok;
  $('msgOk').disabled = false;
  $('msgOk').textContent = ok;
  $('msgCancel').textContent = t(ok ? 'cancel' : 'close');
  msgAction = action;
  if (!$('messageDialog').open) $('messageDialog').showModal();
}

function confirmRemove(s) {
  message(t('removeSource'), t('removeSourceText', s.title), t('remove'), async () => {
    await ask(api.removeSource(s.id));
    $('messageDialog').close();
    await loadState();
    render();
  });
}

/* ---- categorieën ---- */

const saveOrder = guard(async (names) => {
  await ask(api.orderCategories(names));
  await loadState();
  renderCats();
  await render();
});

/** Zet een categorie voor of achter een andere. */
function moveCategory(name, target, after) {
  if (name === target) return;
  const names = st.categories.filter((c) => c !== name);
  names.splice(names.indexOf(target) + (after ? 1 : 0), 0, name);
  saveOrder(names);
}

let dragged = null;
function makeDraggable(b, name) {
  const after = (e) => { const r = b.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
  const clear = () => b.classList.remove('before', 'after');
  b.draggable = true;
  b.ondragstart = (e) => { dragged = name; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); b.classList.add('dragging'); };
  b.ondragend = () => { dragged = null; b.classList.remove('dragging'); };
  b.ondragover = (e) => {
    if (!dragged || dragged === name) return;
    e.preventDefault();
    clear();
    b.classList.add(after(e) ? 'after' : 'before');
  };
  b.ondragleave = clear;
  b.ondrop = (e) => { e.preventDefault(); clear(); if (dragged) moveCategory(dragged, name, after(e)); };
}

function renderCats() {
  $('catsHint').textContent = t(st.categories.length ? 'catsHint' : 'addFirst');
  $('catsSort').disabled = !st.settings.categoryOrder?.length;
  $('catRows').replaceChildren(...st.categories.map((c, i) => {
    const move = (d) => {
      const names = [...st.categories];
      [names[i], names[i + d]] = [names[i + d], names[i]];
      saveOrder(names).then(() => {
        // Houd de focus op dezelfde knop, zodat je kunt doorklikken.
        const [up, down] = $('catRows').children[i + d].querySelectorAll('button');
        const b = d < 0 ? up : down;
        (b.disabled ? (d < 0 ? down : up) : b).focus();
      });
    };
    const arrow = (d, text, key, disabled) => {
      const b = el('button', { textContent: text, title: t(key, c), disabled, onclick: () => move(d) });
      b.setAttribute('aria-label', t(key, c));
      return b;
    };
    const n = st.sources.filter((s) => s.category === c).length;
    return el('div', { className: 'cat' },
      el('b', { textContent: c, title: c }), el('small', { textContent: t('nSources', n) }),
      arrow(-1, '▲', 'up', i === 0), arrow(1, '▼', 'down', i === st.categories.length - 1),
      el('button', { textContent: t('remove'), onclick: () => confirmRemoveCategory(c) }));
  }));
}

function confirmRemoveCategory(name) {
  message(t('removeCat', name), t('removeCatWhat'), t('remove'), async () => {
    await ask(api.removeCategory({ name, moveTo: $('msgChoice').querySelector('input:checked').value || null }));
    $('messageDialog').close();
    await loadState();
    renderCats();
    await render();
    toast(t('catRemoved'));
  });
  const others = st.categories.filter((c) => c !== name);
  const option = (value, label, checked) => el('label', {}, el('input', { type: 'radio', name: 'moveTo', value, checked }), ` ${label}`);
  // Verplaatsen staat voor als het kan: daarbij gaat niets verloren.
  $('msgChoice').replaceChildren(...others.map((c, i) => option(c, t('removeCatMove', c), i === 0)), option('', t('removeCatAll'), !others.length));
}

/* ---- breaking news ---- */

function openBreaking() {
  const on = new Set(st.settings.breakingCategories);
  $('brkCats').replaceChildren(...(st.categories.length
    ? st.categories.map((c) => el('label', {}, el('input', { type: 'checkbox', value: c, checked: on.has(c) }), ` ${c}`))
    : [el('p', { textContent: t('addFirst') })]));
  $('brkHours').value = String(st.settings.breakingHours);
  $('brkSave').disabled = !st.categories.length;
  $('breakingDialog').showModal();
}

/* ---- updates ---- */

const checkUpdate = guard(async () => {
  $('update').disabled = true;
  try {
    const u = await ask(api.updateCheck());
    if (u.available) {
      message(t('available', u.version), `${t('have', u.current)}\n\n${t('updateHow')}`, t('download'), async () => {
        $('msgOk').disabled = true;
        $('msgOk').textContent = t('downloading');
        await ask(api.updateInstall());
        $('msgOk').textContent = t('dmgOpened');
      });
    } else if (u.pending) message(t('coming', u.version), t('comingText'));
    else message(t('latest'), t('version', u.current));
  } finally { $('update').disabled = false; }
});

/* ---- verversen ---- */

const refresh = guard(async () => {
  if (busy || !st.sources.length) return;
  busy = true;
  renderStatus();
  try {
    const r = await ask(api.refresh());
    toast(r.added ? t('newArticles', r.added) : t(r.failed === r.sources ? 'allFailed' : 'noNew'));
  } finally { busy = false; renderStatus(); }
});

// Ook na het verversen bij het starten of via het menu.
api.onRefreshed(guard(async () => {
  await loadState();
  if (article) { renderTabs(); renderStatus(); } else await render();
}));
api.onUpdateFound((u) => { newVersion = u.version; $('update').classList.add('found'); renderStatus(); });
api.onUpdateProgress((pct) => { $('msgOk').textContent = `${t('downloading')} ${pct}%`; });

/* ---- taal ---- */

function applyLanguage() {
  document.documentElement.lang = st.language;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-t-placeholder]')) e.placeholder = t(e.dataset.tPlaceholder);
  for (const e of document.querySelectorAll('[data-t-label]')) e.setAttribute('aria-label', t(e.dataset.tLabel));
  for (const o of $('brkHours').options) o.textContent = t('hours', Number(o.value));
  $('glassButton').title = t('glass');
  const b = $('langButton');
  b.querySelector('img').src = `flags/${st.language}.svg`;
  b.querySelector('span').textContent = st.language.toUpperCase();
  b.title = t('language');
  b.setAttribute('aria-label', `${t('language')}: ${LANGUAGES[st.language].name}`);
  $('langMenu').replaceChildren(...Object.entries(LANGUAGES).map(([code, { name }]) => {
    const item = el('button', { lang: code, onclick: guard(async () => {
      toggleLanguageMenu(false);
      await ask(api.setLanguage(code));
      await loadState();
      applyLanguage();
      await render();
      b.focus();
    }) }, el('img', { src: `flags/${code}.svg`, alt: '' }), name);
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', String(code === st.language));
    return item;
  }));
}

function toggleLanguageMenu(open) {
  $('langMenu').hidden = !open;
  $('langButton').setAttribute('aria-expanded', String(open));
  if (open) $('langMenu').querySelector('[aria-checked=true]').focus();
}

$('langButton').onclick = () => toggleLanguageMenu($('langMenu').hidden);
document.addEventListener('pointerdown', (e) => { if (!$('lang').contains(e.target)) toggleLanguageMenu(false); });
$('langMenu').onkeydown = (e) => {
  const items = [...$('langMenu').children];
  const i = items.indexOf(document.activeElement);
  if (e.key === 'Escape') { toggleLanguageMenu(false); $('langButton').focus(); }
  else if (e.key === 'ArrowDown') items[(i + 1) % items.length].focus();
  else if (e.key === 'ArrowUp') items[(i + items.length - 1) % items.length].focus();
  else return;
  e.preventDefault();
  e.stopPropagation();
};

/* ---- transparantie ---- */

const START = 60; // stand van de schuif als je een stijl kiest terwijl hij op 0 staat

function showGlass({ style, amount }) {
  document.body.dataset.glass = style;
  document.documentElement.style.setProperty('--t', amount / 100);
  $('glassAmount').value = amount;
  $('glassOut').textContent = $('glassButton').querySelector('span').textContent = `${amount}%`;
  document.querySelector(`#glassStyles [value=${style}]`).checked = true;
}

// Tijdens het schuiven verandert alleen het beeld; opslaan gebeurt bij loslaten.
// Tussen 0 en meer moet macOS het matglas aan- of uitzetten, dus dat gaat meteen door.
function setGlass(change, save) {
  const old = st.settings.glass;
  const glass = { ...old, ...change };
  st.settings.glass = glass;
  showGlass(glass);
  if (save || !old.amount !== !glass.amount) return ask(api.setGlass(glass));
}

function toggleGlass(open) {
  $('glassPanel').hidden = !open;
  $('glassButton').setAttribute('aria-expanded', String(open));
  if (open) $('glassAmount').focus();
}

$('glassButton').onclick = () => toggleGlass($('glassPanel').hidden);
$('glassAmount').oninput = guard((e) => setGlass({ amount: Number(e.target.value) }));
$('glassAmount').onchange = guard((e) => setGlass({ amount: Number(e.target.value) }, true));
$('glassStyles').onchange = guard((e) => setGlass({ style: e.target.value, amount: st.settings.glass.amount || START }, true));
document.addEventListener('pointerdown', (e) => { if (!$('glass').contains(e.target)) toggleGlass(false); });
$('glass').onkeydown = (e) => {
  if (e.key === 'Escape' && !$('glassPanel').hidden) { toggleGlass(false); $('glassButton').focus(); e.stopPropagation(); }
};

/* ---- bediening ---- */

$('refresh').onclick = refresh;
$('update').onclick = checkUpdate;
$('add').onclick = () => openSource();
$('choose').onclick = openBreaking;
$('manage').onclick = () => { renderCats(); $('catsDialog').showModal(); };
$('catsSort').onclick = () => saveOrder([]);
$('goBreaking').onclick = () => go({ type: 'breaking' });
$('goSources').onclick = () => go({ type: 'sources' });
$('prev').onclick = $('artPrev').onclick = () => turn(-1);
$('next').onclick = $('artNext').onclick = () => turn(1);
$('artBack').onclick = closeArticle;
$('artWeb').onclick = guard(() => ask(api.browse(article.id)));
$('srcSave').onclick = saveSource;
$('brkSave').onclick = guard(async (e) => {
  e.preventDefault();
  const categories = [...$('brkCats').querySelectorAll('input:checked')].map((i) => i.value);
  await ask(api.saveBreaking({ categories, hours: Number($('brkHours').value) }));
  $('breakingDialog').close();
  await loadState();
  render();
});
$('msgOk').onclick = async (e) => {
  e.preventDefault();
  try { if (msgAction) await msgAction(); } catch (err) { $('msgError').textContent = translateError(st.language, err.message); $('msgOk').disabled = false; $('msgOk').textContent = t('retry'); }
};
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

let searchTimer;
$('search').oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(guard(() => { page = 0; return renderList(); }), 200); };

let resizeTimer;
window.onresize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(guard(() => (article ? layoutArticle() : $('listView').hidden ? null : renderList())), 100); };

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT)$/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1);
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1);
  else if (e.key === 'Escape' && article) closeArticle();
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !$('listView').hidden) {
    const rows = [...$('rows').children];
    const i = rows.indexOf(document.activeElement);
    const next = rows[i < 0 ? 0 : i + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) next.focus();
  } else return;
  e.preventDefault();
});

const tick = () => { $('clock').textContent = new Date().toLocaleTimeString(locale(), { hour12: false }); };
setInterval(tick, 1000);
tick();
document.body.classList.toggle('mac', api.mac);
document.fonts.ready.then(guard(async () => { await loadState(); showGlass(st.settings.glass); applyLanguage(); await render(); }));
