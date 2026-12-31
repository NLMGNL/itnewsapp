'use strict';
// Leest RSS 2.0, RSS 1.0 (RDF) en Atom, en zoekt de feed bij een gewoon webadres.
const { parseDocument, DomUtils } = require('htmlparser2');
const { fetchText, parseUrl } = require('./fetch');
const { htmlToBlocks, plainText } = require('./html');

const COMMON_PATHS = ['/feed', '/rss', '/rss.xml', '/feed.xml', '/atom.xml', '/index.xml'];

const kids = (el, ...names) => (el ? el.children.filter((c) => c.name && names.includes(c.name.toLowerCase())) : []);
const kid = (el, ...names) => { for (const n of names) { const [hit] = kids(el, n); if (hit) return hit; } return null; };
const text = (el) => (el ? DomUtils.textContent(el).trim() : '');

function absolute(href, base) {
  try { const u = new URL(href.trim(), base); return /^https?:$/.test(u.protocol) ? u.toString() : null; } catch (_) { return null; }
}

function date(s) {
  const t = Date.parse(s);
  return Number.isFinite(t) && t > 0 ? t : null;
}

function atomLink(el) {
  const links = kids(el, 'link').filter((l) => l.attribs.href);
  const hit = links.find((l) => !l.attribs.rel || l.attribs.rel === 'alternate') || links[0];
  return hit ? hit.attribs.href : '';
}

function atomContent(el) {
  if (!el) return '';
  return el.attribs.type === 'xhtml' ? DomUtils.getInnerHTML(el) : text(el);
}

/** Geeft { title, items } terug, of null als dit geen feed is. */
function parseFeed(xml, baseUrl) {
  const roots = parseDocument(xml, { xmlMode: true }).children.filter((c) => c.name);
  const root = roots.find((r) => /^(rss|rdf:rdf|feed|atom:feed)$/i.test(r.name));
  if (!root) return null;
  const isAtom = /feed$/i.test(root.name);
  const channel = isAtom ? root : kid(root, 'channel');
  if (!channel) return null;
  const nodes = isAtom ? kids(root, 'entry') : [...kids(channel, 'item'), ...kids(root, 'item')];

  const items = [];
  const seen = new Set();
  for (const n of nodes) {
    const guidEl = kid(n, 'guid', 'id');
    const rawLink = isAtom ? atomLink(n) : text(kid(n, 'link')) || atomLink(n) || (guidEl && guidEl.attribs.ispermalink !== 'false' && guidEl.attribs.isPermaLink !== 'false' ? text(guidEl) : '');
    const url = rawLink ? absolute(rawLink, baseUrl) : null;
    const bodies = [kid(n, 'content:encoded'), kid(n, 'content'), kid(n, 'description'), kid(n, 'summary')].map((e) => htmlToBlocks(atomContent(e)));
    const size = (b) => b.reduce((s, x) => s + x.text.length, 0);
    const blocks = bodies.reduce((a, b) => (size(b) > size(a) ? b : a), []);
    const title = plainText(text(kid(n, 'title'))) || (blocks[0] ? blocks[0].text.slice(0, 100) : '');
    if (!title) continue;
    const guid = text(guidEl) || url || title;
    if (seen.has(guid)) continue;
    seen.add(guid);
    items.push({ guid, url, title, blocks, published: date(text(kid(n, 'pubdate', 'dc:date', 'published', 'updated'))) });
  }
  return { title: plainText(text(kid(channel, 'title'))), items };
}

/** Feeds waar een webpagina zelf naar verwijst. */
function feedLinks(html, baseUrl) {
  const doc = parseDocument(html);
  return DomUtils.findAll((e) => e.name === 'link' && /\balternate\b/i.test(e.attribs.rel || '') && /application\/(rss|atom)\+xml/i.test(e.attribs.type || '') && e.attribs.href, doc.children)
    // de reactiesfeed van WordPress is geen nieuws
    .filter((e) => !/comments?\b|reacties/i.test(`${e.attribs.title || ''} ${e.attribs.href}`))
    .map((e) => absolute(e.attribs.href, baseUrl)).filter(Boolean);
}

async function loadFeed(url, fetchImpl) {
  const page = await fetchText(url, fetchImpl);
  const feed = parseFeed(page.text, page.url);
  if (!feed) throw new Error('Dit adres geeft geen nieuwsfeed terug.');
  return feed;
}

/** Zoekt bij een ingevoerde url de feed: de url zelf, een verwijzing op de pagina, of een gangbaar pad. */
async function discover(input, fetchImpl) {
  const url = parseUrl(input);
  const page = await fetchText(url, fetchImpl);
  const direct = parseFeed(page.text, page.url);
  if (direct) return { url, feedUrl: url, feed: direct };
  const tries = [...new Set([...feedLinks(page.text, page.url), ...COMMON_PATHS.map((p) => absolute(p, page.url))])];
  for (const feedUrl of tries) {
    try {
      const feed = await loadFeed(feedUrl, fetchImpl);
      if (feed.items.length) return { url, feedUrl, feed };
    } catch (_) { /* volgende proberen */ }
  }
  throw new Error('Op deze site is geen nieuwsfeed (RSS of Atom) gevonden. Probeer het adres van de feed zelf.');
}

module.exports = { parseFeed, feedLinks, loadFeed, discover };
