'use strict';
// Opslag van bronnen, artikelen en instellingen in één SQLite-bestand.
const { DatabaseSync } = require('node:sqlite');

const KEEP_DAYS = 30; // zo lang blijft een artikel bewaard nadat het uit de feed is verdwenen
const ACCENTS = /[%_\\]/g;

// categoryOrder is leeg zolang de categorieën alfabetisch staan; language is null tot er een taal is gekozen.
const DEFAULTS = { breakingCategories: [], breakingHours: 6, categoryOrder: [], language: null, glass: { style: 'D', amount: 0 } };

class Db {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS sources (
        id INTEGER PRIMARY KEY,
        url TEXT NOT NULL,
        feed_url TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        category TEXT NOT NULL COLLATE NOCASE,
        last_fetched INTEGER,
        last_error TEXT
      );
      CREATE TABLE IF NOT EXISTS articles (
        id INTEGER PRIMARY KEY,
        source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        guid TEXT NOT NULL,
        url TEXT,
        title TEXT NOT NULL,
        blocks TEXT NOT NULL,
        full_blocks TEXT,
        published INTEGER NOT NULL,
        last_seen INTEGER NOT NULL,
        read INTEGER NOT NULL DEFAULT 0,
        UNIQUE (source_id, guid)
      );
      CREATE INDEX IF NOT EXISTS articles_published ON articles (published DESC, id DESC);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  close() { this.db.close(); }

  tx(fn) {
    this.db.exec('BEGIN');
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (err) { this.db.exec('ROLLBACK'); throw err; }
  }

  /* ---- bronnen ---- */

  sources() {
    const order = this.categories();
    return this.db.prepare(`
      SELECT s.*, (SELECT COUNT(*) FROM articles a WHERE a.source_id = s.id) AS articles
      FROM sources s ORDER BY s.title COLLATE NOCASE`).all()
      .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
  }

  /** 'Tech' en 'tech' zijn dezelfde categorie; de eerste schrijfwijze blijft staan. */
  categoryName(name) {
    const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) throw new Error('e-category');
    const hit = this.db.prepare('SELECT category FROM sources WHERE category = ? COLLATE NOCASE LIMIT 1').get(clean);
    return hit ? hit.category : clean;
  }

  addSource({ url, feedUrl, title, category }) {
    if (this.hasFeed(feedUrl)) throw new Error('e-duplicate');
    const r = this.db.prepare('INSERT INTO sources (url, feed_url, title, category) VALUES (?, ?, ?, ?)')
      .run(url, feedUrl, title, this.categoryName(category));
    return Number(r.lastInsertRowid);
  }

  hasFeed(feedUrl) { return Boolean(this.db.prepare('SELECT 1 FROM sources WHERE feed_url = ?').get(feedUrl)); }

  setCategory(id, category) {
    const old = this.db.prepare('SELECT category FROM sources WHERE id = ?').get(id);
    if (!old) return;
    // Alleen de schrijfwijze wijzigen mag ook: dan geldt die voor de hele categorie.
    const typed = String(category || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (typed && typed.toLowerCase() === old.category.toLowerCase()) {
      this.db.prepare('UPDATE sources SET category = ? WHERE category = ?').run(typed, old.category);
    } else {
      this.db.prepare('UPDATE sources SET category = ? WHERE id = ?').run(this.categoryName(category), id);
    }
  }

  removeSource(id) { this.db.prepare('DELETE FROM sources WHERE id = ?').run(id); }

  setResult(id, error) {
    if (error) this.db.prepare('UPDATE sources SET last_error = ? WHERE id = ?').run(error, id);
    else this.db.prepare('UPDATE sources SET last_error = NULL, last_fetched = ? WHERE id = ?').run(Date.now(), id);
  }

  /** In de zelfgekozen volgorde; nieuwe categorieën komen achteraan. Zonder eigen volgorde alfabetisch. */
  categories() {
    const names = this.db.prepare('SELECT DISTINCT category AS name FROM sources').all().map((r) => r.name).sort((a, b) => a.localeCompare(b, 'nl'));
    const order = this.get('categoryOrder').map((c) => c.toLowerCase());
    const rank = (c) => { const i = order.indexOf(c.toLowerCase()); return i < 0 ? order.length : i; };
    return names.sort((a, b) => rank(a) - rank(b));
  }

  /** Een lege lijst zet de alfabetische volgorde terug. */
  orderCategories(names) { this.set('categoryOrder', names.map(String)); }

  /** Verplaatst de bronnen naar moveTo, of verwijdert ze als dat ontbreekt. */
  removeCategory(name, moveTo) {
    if (moveTo) {
      const target = this.categories().find((c) => c === moveTo && c !== name);
      if (!target) throw new Error('e-category');
      this.db.prepare('UPDATE sources SET category = ? WHERE category = ?').run(target, name);
    } else this.db.prepare('DELETE FROM sources WHERE category = ?').run(name);
    // Een nieuwe categorie met dezelfde naam begint later weer schoon.
    const { breakingCategories, categoryOrder } = this.settings();
    this.set('breakingCategories', breakingCategories);
    this.set('categoryOrder', categoryOrder.filter((c) => c.toLowerCase() !== name.toLowerCase()));
  }

  /* ---- artikelen ---- */

  /** Slaat de artikelen van één bron op en geeft terug hoeveel er nieuw waren. */
  saveArticles(sourceId, items, now = Date.now()) {
    const find = this.db.prepare('SELECT id, title, blocks FROM articles WHERE source_id = ? AND guid = ?');
    const insert = this.db.prepare('INSERT INTO articles (source_id, guid, url, title, blocks, published, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)');
    const seen = this.db.prepare('UPDATE articles SET last_seen = ? WHERE id = ?');
    // Bij een gewijzigd artikel vervalt de eerder opgehaalde volledige tekst.
    const update = this.db.prepare('UPDATE articles SET url = ?, title = ?, blocks = ?, full_blocks = NULL, last_seen = ? WHERE id = ?');
    return this.tx(() => {
      let added = 0;
      for (const it of items) {
        const blocks = JSON.stringify(it.blocks);
        const old = find.get(sourceId, it.guid);
        if (!old) {
          insert.run(sourceId, it.guid, it.url, it.title, blocks, Math.min(it.published || now, now), now);
          added++;
        } else if (old.title !== it.title || old.blocks !== blocks) update.run(it.url, it.title, blocks, now, old.id);
        else seen.run(now, old.id);
      }
      this.db.prepare('DELETE FROM articles WHERE source_id = ? AND last_seen < ?').run(sourceId, now - KEEP_DAYS * 864e5);
      return added;
    });
  }

  /** view: { type: 'all' | 'breaking' | 'category', category } */
  where(view, q, now) {
    const cond = [];
    const args = [];
    if (view.type === 'category') { cond.push('s.category = ?'); args.push(view.category); }
    if (view.type === 'breaking') {
      const { breakingCategories: cats, breakingHours } = this.settings();
      if (!cats.length) return null;
      cond.push(`s.category IN (${cats.map(() => '?').join(',')})`, 'a.published >= ?');
      args.push(...cats, now - breakingHours * 36e5);
    }
    const text = String(q || '').trim();
    if (text) {
      const like = `%${text.replace(ACCENTS, '\\$&')}%`;
      cond.push("(a.title LIKE ? ESCAPE '\\' OR s.title LIKE ? ESCAPE '\\')");
      args.push(like, like);
    }
    return { sql: cond.length ? `WHERE ${cond.join(' AND ')}` : '', args };
  }

  list({ view, q = '', offset = 0, limit = 20 }, now = Date.now()) {
    const w = this.where(view, q, now);
    if (!w) return { total: 0, items: [] };
    const from = `FROM articles a JOIN sources s ON s.id = a.source_id ${w.sql}`;
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total ${from}`).get(...w.args);
    const items = this.db.prepare(`
      SELECT a.id, a.title, a.published, a.read, s.title AS source, s.category
      ${from} ORDER BY a.published DESC, a.id DESC LIMIT ? OFFSET ?`).all(...w.args, limit, offset);
    return { total, items };
  }

  article(id) {
    const a = this.db.prepare(`
      SELECT a.*, s.title AS source, s.category
      FROM articles a JOIN sources s ON s.id = a.source_id WHERE a.id = ?`).get(id);
    if (!a) return null;
    return { ...a, blocks: JSON.parse(a.blocks), full_blocks: a.full_blocks ? JSON.parse(a.full_blocks) : null };
  }

  markRead(id) { this.db.prepare('UPDATE articles SET read = 1 WHERE id = ?').run(id); }
  saveFull(id, blocks) { this.db.prepare('UPDATE articles SET full_blocks = ? WHERE id = ?').run(JSON.stringify(blocks), id); }

  /* ---- instellingen ---- */

  get(key) {
    const r = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return r ? JSON.parse(r.value) : DEFAULTS[key];
  }

  set(key, value) {
    this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  }

  settings() {
    const out = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, this.get(k)]));
    // Een categorie zonder bronnen bestaat niet meer.
    const known = new Map(this.categories().map((c) => [c.toLowerCase(), c]));
    out.breakingCategories = out.breakingCategories.map((c) => known.get(c.toLowerCase())).filter(Boolean);
    return out;
  }

  /** style: A helder glas, B matglas, C hologram, D hologram op matglas; amount: transparantie van 0 tot 100. */
  saveGlass({ style, amount }) {
    this.set('glass', {
      style: ['A', 'B', 'C', 'D'].includes(style) ? style : DEFAULTS.glass.style,
      amount: Math.min(100, Math.max(0, Math.round(Number(amount)) || 0)),
    });
  }

  saveBreaking({ categories, hours }) {
    this.set('breakingCategories', (categories || []).map(String));
    this.set('breakingHours', Math.min(72, Math.max(1, Math.round(Number(hours)) || DEFAULTS.breakingHours)));
  }
}

module.exports = { Db };
