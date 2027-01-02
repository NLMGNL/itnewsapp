'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { Db } = require('../lib/db');
const { parseFeed, feedLinks, discover } = require('../lib/feeds');
const { parseUrl, fetchText } = require('../lib/fetch');
const { htmlToBlocks } = require('../lib/html');
const { extract } = require('../lib/reader');
const updater = require('../lib/updater');
const { TEXTS, translate, translateError } = require('../renderer/i18n');

const RSS = `<?xml version="1.0"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="m"><channel>
<title>Test &amp; Nieuws</title><link>https://x.test/</link>
<item><title><![CDATA[Grote brand &amp; rook]]></title><link>https://x.test/1</link><guid isPermaLink="false">a1</guid><pubDate>Thu, 31 Dec 2026 10:00:00 +0100</pubDate>
<description>&lt;p&gt;Kort caf&amp;eacute;&lt;/p&gt;</description><content:encoded><![CDATA[<h2>Kop</h2><p>Eerste <b>alinea</b>.</p><script>x()</script><ul><li>punt</li></ul>]]></content:encoded><media:title>niet deze</media:title></item>
<item><title>Relatief</title><link>/2</link></item><item><title>Relatief</title><link>/2</link></item><item><link>javascript:alert(1)</link><title>Fout</title></item></channel></rss>`;
const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Atoom</title><entry><title type="html">A &amp;amp; B</title><id>urn:1</id><link rel="self" href="/zelf"/><link href="/art"/><updated>2026-12-30T10:00:00Z</updated><published>2026-12-29T10:00:00Z</published><content type="xhtml"><div><p>Een</p><p>Twee</p></div></content></entry></feed>`;
const RDF = `<rdf:RDF xmlns:rdf="r"><channel><title>Oud</title></channel><item><title>I</title><link>https://x.test/i</link><dc:date>2026-12-29T10:00:00Z</dc:date></item></rdf:RDF>`;

const item = (guid, o = {}) => ({ guid, url: null, title: guid, blocks: [], published: null, ...o });
const memory = (t) => { const db = new Db(':memory:'); t.after(() => db.close()); return db; };
const add = (db, name, category) => db.addSource({ url: `https://${name}`, feedUrl: `https://${name}/rss`, title: name, category });

async function server(t, routes) {
  const s = http.createServer((q, r) => {
    const hit = routes[q.url];
    if (!hit) { r.writeHead(404); return r.end('nee'); }
    r.writeHead(200, { 'Content-Type': hit.type || 'text/html' });
    return r.end(hit.body);
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => { s.closeAllConnections(); s.close(); });
  return `http://localhost:${s.address().port}`;
}

test('RSS: titel, tekst, datum, relatieve links, dubbele en onveilige links', () => {
  const f = parseFeed(RSS, 'https://x.test/feed');
  assert.equal(f.title, 'Test & Nieuws');
  assert.equal(f.items.length, 3);
  assert.equal(f.items[0].title, 'Grote brand & rook');
  assert.equal(f.items[0].published, Date.parse('2026-12-31T09:00:00Z'));
  assert.deepEqual(f.items[0].blocks, [{ type: 'h', text: 'Kop' }, { type: 'p', text: 'Eerste alinea.' }, { type: 'li', text: 'punt' }]);
  assert.equal(f.items[1].url, 'https://x.test/2');
  assert.equal(f.items[2].url, null);
});

test('Atom en RDF', () => {
  const [a] = parseFeed(ATOM, 'https://x.test/feed').items;
  assert.deepEqual([a.title, a.url, a.blocks.length, a.published], ['A & B', 'https://x.test/art', 2, Date.parse('2026-12-29T10:00:00Z')]);
  const r = parseFeed(RDF, 'https://x.test/');
  assert.equal(r.items[0].published, Date.parse('2026-12-29T10:00:00Z'));
  assert.equal(parseFeed('<html><body>hoi</body></html>', 'https://x.test/'), null);
});

test('url invoer', () => {
  assert.equal(parseUrl(' nos.nl '), 'https://nos.nl/');
  assert.equal(parseUrl('feed://x.test/rss'), 'https://x.test/rss');
  assert.equal(parseUrl('feed:https://x.test/rss'), 'https://x.test/rss');
  for (const bad of ['', 'nieuws', 'file:///etc/passwd', 'javascript:alert(1)']) assert.throws(() => parseUrl(bad), /^Error: e-url$/);
});

test('feed zoeken bij een webadres', async (t) => {
  const base = await server(t, {
    '/': { body: '<link rel="alternate" type="application/rss+xml" title="Comments" href="/comments/feed"><link rel="alternate" type="application/rss+xml" href="/nieuws.xml">' },
    '/nieuws.xml': { body: RSS },
    '/blog': { body: '<p>geen verwijzing</p>' },
    '/feed.xml': { body: ATOM },
  });
  assert.equal((await discover(`${base}/`, fetch)).feedUrl, `${base}/nieuws.xml`);
  assert.equal((await discover(`${base}/nieuws.xml`, fetch)).feed.items.length, 3);
  assert.equal((await discover(`${base}/blog`, fetch)).feedUrl, `${base}/feed.xml`);
  await assert.rejects(discover(`${base}/weg`, fetch), /e-http:404/);
  assert.deepEqual(feedLinks('<link rel="stylesheet" href="x">', base), []);
});

test('site zonder feed, onbereikbare site en andere tekenset', async (t) => {
  const base = await server(t, { '/': { body: '<p>niets</p>' }, '/oud': { type: 'text/xml; charset=iso-8859-1', body: Buffer.from('caf\xe9', 'latin1') } });
  await assert.rejects(discover(base, fetch), /e-nofeed/);
  assert.equal((await fetchText(`${base}/oud`, fetch)).text, 'café');
  await assert.rejects(fetchText('http://localhost:1/', fetch), /e-network/);
});

test('artikelen: alleen nieuwe tellen, wijzigingen bijwerken, gelezen blijft gelezen', (t) => {
  const db = memory(t);
  const id = add(db, 'a', 'Tech');
  assert.equal(db.saveArticles(id, [item('1'), item('2')]), 2);
  const { items } = db.list({ view: { type: 'all' } });
  db.markRead(items[0].id);
  db.saveFull(items[0].id, [{ type: 'p', text: 'vol' }]);
  assert.equal(db.saveArticles(id, [item('1'), item('2'), item('3')]), 1);
  assert.ok(db.article(items[0].id).full_blocks);
  assert.equal(db.saveArticles(id, [item(items[0].title, { title: 'Nieuw' })]), 0);
  const a = db.article(items[0].id);
  assert.deepEqual([a.title, a.read, a.full_blocks], ['Nieuw', 1, null]);
});

test('oude artikelen verdwijnen pas als ze uit de feed zijn', (t) => {
  const db = memory(t);
  const id = add(db, 'a', 'Tech');
  const now = Date.now();
  db.saveArticles(id, [item('blijft'), item('weg')], now - 40 * 864e5);
  assert.equal(db.saveArticles(id, [item('blijft')], now), 0);
  assert.deepEqual(db.list({ view: { type: 'all' } }).items.map((a) => a.title), ['blijft']);
});

test('categorieën, zoeken en bladzijden', (t) => {
  const db = memory(t);
  const a = add(db, 'a', 'Tech');
  const b = add(db, 'b', ' tech ');
  const c = add(db, 'c', 'Sport');
  assert.deepEqual(db.categories(), ['Sport', 'Tech']);
  assert.throws(() => add(db, 'a', 'Sport'), /e-duplicate/);
  assert.throws(() => add(db, 'd', '  '), /e-category/);
  db.saveArticles(a, Array.from({ length: 25 }, (_, i) => item(`t${i}`, { published: 1000 + i })));
  db.saveArticles(b, [item('100% raak')]);
  db.saveArticles(c, [item('goal')]);
  const tech = { type: 'category', category: 'Tech' };
  const p2 = db.list({ view: tech, offset: 20, limit: 20 });
  assert.deepEqual([p2.total, p2.items.length, p2.items.at(-1).title], [26, 6, 't0']);
  assert.equal(db.list({ view: { type: 'all' }, q: '0%' }).total, 1);
  db.setCategory(a, 'TECH');
  assert.deepEqual(db.categories(), ['Sport', 'TECH']);
  db.setCategory(c, 'Overig');
  db.removeSource(a);
  assert.equal(db.list({ view: { type: 'all' } }).total, 2);
});

test('breaking news: alleen gekozen categorieën en recente artikelen', (t) => {
  const db = memory(t);
  const now = Date.now();
  const a = add(db, 'a', 'Tech');
  const b = add(db, 'b', 'Sport');
  db.saveArticles(a, [item('vers', { published: now - 36e5 }), item('oud', { published: now - 9 * 36e5 })]);
  db.saveArticles(b, [item('sport', { published: now })]);
  const titles = () => db.list({ view: { type: 'breaking' } }).items.map((x) => x.title);
  assert.deepEqual(titles(), []);
  db.saveBreaking({ categories: ['Tech'], hours: 6 });
  assert.deepEqual(titles(), ['vers']);
  db.saveBreaking({ categories: ['Tech', 'Sport'], hours: 12 });
  assert.deepEqual(titles(), ['sport', 'vers', 'oud']);
  db.removeSource(b);
  assert.deepEqual(db.settings().breakingCategories, ['Tech']);
});

test('volgorde van categorieën: alfabetisch, eigen volgorde en nieuwe achteraan', (t) => {
  const db = memory(t);
  for (const c of ['Sport', 'Économie', 'Tech', 'Buitenland']) add(db, c.toLowerCase(), c);
  assert.deepEqual(db.categories(), ['Buitenland', 'Économie', 'Sport', 'Tech']);
  db.orderCategories(['Tech', 'Sport', 'Buitenland', 'Économie']);
  add(db, 'auto', 'Auto');
  assert.deepEqual(db.categories(), ['Tech', 'Sport', 'Buitenland', 'Économie', 'Auto']);
  assert.deepEqual(db.sources().map((s) => s.category), db.categories());
  db.orderCategories([]);
  assert.equal(db.categories()[0], 'Auto');
});

test('categorie verwijderen: met bronnen of bronnen verplaatsen', (t) => {
  const db = memory(t);
  const ids = ['Sport', 'Tech', 'Auto'].map((c) => add(db, c.toLowerCase(), c));
  for (const id of ids) db.saveArticles(id, [item('x')]);
  db.saveBreaking({ categories: ['Sport', 'Tech'], hours: 6 });
  db.orderCategories(['Tech', 'Sport', 'Auto']);
  assert.throws(() => db.removeCategory('Tech', 'Tech'), /e-category/);
  assert.throws(() => db.removeCategory('Tech', 'Bestaat niet'), /e-category/);
  db.removeCategory('Tech', 'Auto');
  assert.deepEqual(db.categories(), ['Sport', 'Auto']);
  assert.equal(db.list({ view: { type: 'category', category: 'Auto' } }).total, 2);
  db.removeCategory('Sport');
  assert.equal(db.list({ view: { type: 'all' } }).total, 2);
  add(db, 'nieuw', 'Sport');
  assert.deepEqual([db.settings().breakingCategories, db.settings().categoryOrder], [[], ['Auto']]);
});

test('transparantie: standaard uit, grenzen en onbekende stijl', (t) => {
  const db = memory(t);
  assert.deepEqual(db.settings().glass, { style: 'D', amount: 0 });
  db.saveGlass({ style: 'A', amount: 140.4 });
  assert.deepEqual(db.settings().glass, { style: 'A', amount: 100 });
  db.saveGlass({ style: 'x', amount: 'y' });
  assert.deepEqual(db.settings().glass, { style: 'D', amount: 0 });
});

test('vertalingen zijn compleet en enkelvoud/meervoud klopt', () => {
  const keys = Object.keys(TEXTS.nl);
  for (const [lang, texts] of Object.entries(TEXTS)) {
    assert.deepEqual(Object.keys(texts), keys, lang);
    for (const k of keys) assert.deepEqual([...new Set(texts[k].match(/\{\w\}|\|/g))].sort(), [...new Set(TEXTS.nl[k].match(/\{\w\}|\|/g))].sort(), `${lang}.${k}`);
  }
  assert.equal(translate('nl', 'nArticles', 1), '1 artikel');
  assert.equal(translate('fr', 'nArticles', 0), '0 article');
  assert.equal(translate('en', 'nArticles', 0), '0 articles');
  assert.equal(translateError('de', 'e-http:404'), 'Die Website antwortet mit Fehler 404.');
  assert.equal(translateError('en', 'iets anders'), 'iets anders');
});

test('tekst uit een webpagina', () => {
  const p = '<p>Dit is een alinea met genoeg tekst, komma\'s en woorden om als artikel te worden herkend door de lezer.</p>';
  const blocks = extract(`<html><head><title>T</title></head><body><nav><a href="/">Menu</a></nav><article>${p.repeat(8)}</article></body></html>`);
  assert.equal(blocks.length, 8);
  assert.deepEqual(htmlToBlocks('a<br>b'), [{ type: 'p', text: 'a' }, { type: 'p', text: 'b' }]);
});

test('updates: versie, juiste chip en controlegetal', async (t) => {
  const body = Buffer.from('dmg');
  const digest = crypto.createHash('sha256').update(body).digest('hex');
  const rel = { tag_name: 'v1.10.0', assets: ['arm64', 'x64'].map((a) => ({ name: `IT-News-App-1.10.0-${a}.dmg`, browser_download_url: a, digest: `sha256:${digest}` })) };
  assert.equal(updater.pick(rel, '1.9.0', 'x64').url, 'x64');
  assert.equal(updater.pick(rel, '1.10.0', 'x64').available, false);
  assert.equal(updater.pick({ ...rel, assets: [] }, '1.9.0', 'x64').pending, true);
  assert.equal((await updater.check('1.0.0', 'arm64', async () => new Response('', { status: 404 }))).available, false);

  const base = await server(t, { '/x.dmg': { body } });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'itnews-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const info = { url: `${base}/x.dmg`, name: 'x.dmg', sha256: digest };
  assert.deepEqual(fs.readFileSync(await updater.download(info, dir, fetch, () => {})), body);
  await assert.rejects(updater.download({ ...info, name: 'y.dmg', sha256: '0'.repeat(64) }, dir, fetch, () => {}), /e-damaged/);
  assert.deepEqual(fs.readdirSync(dir), ['x.dmg']);
});
