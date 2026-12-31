'use strict';
const $ = (id) => document.getElementById(id);
const ROW = 44; // hoogte van .row

let st = { sources: [], categories: [], settings: { breakingCategories: [], breakingHours: 6 }, lastFetched: 0 };
let view = { type: 'all' }; // all | breaking | category | sources
let page = 0;
let total = 0;
let ids = [];
let article = null;
let artPage = 0;
let artPages = 1;
let busy = false;
let listCall = 0;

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
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (err) { toast(err.message); } };

const time = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const when = (t) => (sameDay(t, Date.now()) ? time(t) : new Date(t).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit' }));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---- kader: tabbladen, status ---- */

const sameView = (a, b) => a.type === b.type && a.category === b.category;
const viewName = (v) => ({ all: 'Al het nieuws', breaking: 'Breaking news', sources: 'Bronnen' }[v.type] || v.category);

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
    return b;
  };
  $('tabs').replaceChildren(
    tab({ type: 'breaking' }, 'Breaking news', 'brk'),
    tab({ type: 'all' }, 'Al het nieuws'),
    ...st.categories.map((c) => tab({ type: 'category', category: c }, c)),
    tab({ type: 'sources' }, `Bronnen (${st.sources.length})`, 'last'),
  );
}

function renderStatus() {
  const failed = st.sources.filter((s) => s.last_error).length;
  const p = $('status');
  p.className = 'pill' + (busy ? ' busy' : failed ? ' bad' : '');
  p.textContent = busy ? 'Nieuws ophalen…'
    : failed ? `${count(failed, 'bron', 'bronnen')} niet bereikt`
      : st.lastFetched ? `Bijgewerkt ${when(st.lastFetched)}` : '';
  $('refresh').disabled = busy || !st.sources.length;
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
  $('listView').hidden = isSources || Boolean(article);
  $('sourcesView').hidden = !isSources || Boolean(article);
  $('articleView').hidden = !article;
  if (article) layoutArticle();
  else if (isSources) renderSources();
  else await renderList();
}

/* ---- overzicht ---- */

function emptyState() {
  if ($('search').value.trim()) return ['Geen artikelen gevonden.'];
  if (!st.sources.length) return ['Er zijn nog geen bronnen. Voeg de url van een nieuwssite toe om te beginnen.', 'Bron toevoegen', () => openSource()];
  if (view.type === 'breaking') {
    return st.settings.breakingCategories.length
      ? [`Geen breaking news in ${st.settings.breakingHours === 1 ? 'het laatste uur' : `de laatste ${st.settings.breakingHours} uur`}.`]
      : ['Kies eerst uit welke categorieën je breaking news wilt zien.', 'Kies categorieën', openBreaking];
  }
  return ['Er zijn nog geen artikelen.'];
}

async function renderList() {
  const call = ++listCall;
  $('banner').textContent = view.type === 'all' ? 'Nieuws' : view.type === 'breaking' ? 'Breaking' : view.category;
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
  $('pageInfo').textContent = total ? `blz ${page + 1}/${pages} - ${count(total, 'artikel', 'artikelen')}` : 'nieuwsoverzicht';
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
  $('artDate').textContent = new Date(article.published).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('artTitle').textContent = article.title;
  $('artWeb').disabled = !article.hasUrl;
  $('artNote').textContent = article.needsFull ? 'Volledig artikel ophalen…' : '';
  showBlocks(article.blocks);
  await render();
  $('artBody').focus();
  if (!article.needsFull) return;
  const r = await api.full(id);
  if (!article || article.id !== id) return;
  $('artNote').textContent = r.blocks ? '' : 'Meer tekst is hier niet beschikbaar. Lees verder op de site.';
  if (r.blocks) { showBlocks(r.blocks); layoutArticle(); }
}

function showBlocks(blocks) {
  const list = blocks.length ? blocks : [{ type: 'p', text: 'De bron geeft alleen de titel van dit artikel.' }];
  $('artBody').replaceChildren(...list.map((b) => el(b.type === 'h' ? 'h3' : 'p', { className: b.type === 'li' ? 'li' : '', textContent: b.text })));
}

function layoutArticle() {
  const body = $('artBody');
  const clip = $('artClip');
  const width = clip.clientWidth;
  body.style.columnWidth = `${width}px`;
  const step = width + 40; // column-gap
  artPages = Math.max(1, Math.round((body.scrollWidth + 40) / step));
  artPage = Math.min(artPage, artPages - 1);
  clip.scrollLeft = 0;
  body.style.transform = `translateX(${-artPage * step}px)`;
  $('artPage').textContent = `blz ${artPage + 1}/${artPages}`;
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
    const status = el('td', { className: s.last_error ? 'err' : '' }, el('span', { className: `dot${s.last_error ? ' bad' : ''}` }), s.last_error ? 'Fout' : 'Goed');
    if (s.last_error) status.append(el('small', { textContent: s.last_error }));
    return el('tr', {},
      el('td', {}, el('strong', { textContent: s.title }), el('small', { textContent: s.feed_url, title: s.feed_url })),
      status,
      el('td', {}, el('span', { className: 'tag', textContent: s.category })),
      el('td', { textContent: s.articles }),
      el('td', { textContent: s.last_fetched ? when(s.last_fetched) : '-' }),
      el('td', {},
        el('button', { textContent: 'Categorie wijzigen', onclick: () => openSource(s) }),
        el('button', { textContent: 'Verwijder', onclick: () => confirmRemove(s) })));
  }));
}

let editing = null;
function openSource(source = null) {
  editing = source;
  $('srcHead').textContent = source ? `Categorie van ${source.title}` : 'Bron toevoegen';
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
  if (!editing && !url) return fail('Vul een url in.');
  if (!category) return fail('Vul een categorie in.');
  fail('');
  $('srcSave').disabled = true;
  $('srcSave').textContent = editing ? 'Opslaan…' : 'Site controleren…';
  try {
    const r = await ask(editing ? api.setCategory({ id: editing.id, category }) : api.addSource({ url, category }));
    $('sourceDialog').close();
    await loadState();
    if (!editing) {
      const cat = st.categories.find((c) => c.toLowerCase() === category.toLowerCase());
      toast(`Bron toegevoegd met ${count(r.added, 'artikel', 'artikelen')}.`);
      go({ type: 'category', category: cat });
    } else render();
  } catch (err) { fail(err.message); } finally {
    $('srcSave').disabled = false;
    $('srcSave').textContent = 'Opslaan';
  }
}

/* ---- meldingsvenster ---- */

let msgAction = null;
function message(head, text, ok = '', action = null) {
  $('msgHead').textContent = head;
  $('msgText').textContent = text;
  $('msgError').textContent = '';
  $('msgOk').hidden = !ok;
  $('msgOk').disabled = false;
  $('msgOk').textContent = ok;
  $('msgCancel').textContent = ok ? 'Annuleer' : 'Sluit';
  msgAction = action;
  if (!$('messageDialog').open) $('messageDialog').showModal();
}

function confirmRemove(s) {
  message('Bron verwijderen?', `${s.title} en de ${count(s.articles, 'artikel', 'artikelen')} van deze bron worden verwijderd.`, 'Verwijder', async () => {
    await ask(api.removeSource(s.id));
    $('messageDialog').close();
    await loadState();
    render();
  });
}

/* ---- breaking news ---- */

function openBreaking() {
  const on = new Set(st.settings.breakingCategories);
  $('brkCats').replaceChildren(...(st.categories.length
    ? st.categories.map((c) => el('label', {}, el('input', { type: 'checkbox', value: c, checked: on.has(c) }), ` ${c}`))
    : [el('p', { textContent: 'Voeg eerst een bron met een categorie toe.' })]));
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
      message(`Versie ${u.version} is beschikbaar`, `Je hebt versie ${u.current}.\n\nDe app downloadt de nieuwe versie, opent de DMG en sluit zichzelf. Sleep de app daarna naar Programma's en kies ‘Vervang’. Je bronnen en artikelen blijven bewaard.`, 'Download', async () => {
        $('msgOk').disabled = true;
        $('msgOk').textContent = 'Downloaden…';
        await ask(api.updateInstall());
        $('msgOk').textContent = 'DMG geopend';
      });
    } else if (u.pending) message(`Versie ${u.version} komt eraan`, 'De download voor deze Mac staat nog niet klaar. Probeer het later opnieuw.');
    else message('Je hebt de nieuwste versie', `Versie ${u.current}`);
  } finally { $('update').disabled = false; }
});

/* ---- verversen ---- */

const refresh = guard(async () => {
  if (busy || !st.sources.length) return;
  busy = true;
  renderStatus();
  try {
    const r = await ask(api.refresh());
    toast(r.added ? count(r.added, 'nieuw artikel', 'nieuwe artikelen') : r.failed === r.sources ? 'Het nieuws kon niet worden opgehaald.' : 'Geen nieuwe artikelen.');
  } finally { busy = false; renderStatus(); }
});

// Ook na het verversen bij het starten of via het menu.
api.onRefreshed(guard(async () => {
  await loadState();
  if (article) { renderTabs(); renderStatus(); } else await render();
}));
api.onUpdateFound((u) => { $('update').classList.add('found'); $('update').textContent = `Update ${u.version}`; });
api.onUpdateProgress((pct) => { $('msgOk').textContent = `Downloaden… ${pct}%`; });

/* ---- bediening ---- */

$('refresh').onclick = refresh;
$('update').onclick = checkUpdate;
$('add').onclick = () => openSource();
$('choose').onclick = openBreaking;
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
  try { if (msgAction) await msgAction(); } catch (err) { $('msgError').textContent = err.message; $('msgOk').disabled = false; $('msgOk').textContent = 'Opnieuw'; }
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

const tick = () => { $('clock').textContent = new Date().toLocaleTimeString('nl-NL'); };
setInterval(tick, 1000);
tick();
document.body.classList.toggle('mac', api.mac);
document.fonts.ready.then(guard(async () => { await loadState(); await render(); }));
