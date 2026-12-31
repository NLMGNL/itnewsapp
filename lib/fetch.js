'use strict';
// Haalt een pagina of feed op als tekst, met tijdslimiet, maximale grootte en de juiste tekenset.
const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT = 20000;

function parseUrl(input) {
  let s = String(input || '').trim().replace(/^feed:(\/\/)?/i, (m, slashes) => (slashes ? 'https://' : ''));
  if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch (_) { throw new Error('Dit is geen geldige url.'); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') && u.hostname !== 'localhost') throw new Error('Dit is geen geldige url.');
  u.hash = '';
  return u.toString();
}

function decode(buf, contentType) {
  const head = buf.subarray(0, 2048).toString('latin1');
  const label = (/charset=["']?([\w-]+)/i.exec(contentType) || /<\?xml[^>]*encoding=["']([\w-]+)/i.exec(head) || /<meta[^>]*charset=["']?([\w-]+)/i.exec(head) || [])[1];
  try { return new TextDecoder(label || 'utf-8').decode(buf); } catch (_) { return new TextDecoder().decode(buf); }
}

async function fetchText(url, fetchImpl) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const res = await fetchImpl(url, {
      signal: ctl.signal,
      credentials: 'omit',
      cache: 'no-cache',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ITNewsApp/1.0)', Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/html;q=0.8, */*;q=0.5' },
    });
    if (!res.ok) throw Object.assign(new Error(`De site antwoordt met fout ${res.status}.`), { status: res.status });
    const chunks = [];
    let size = 0;
    for await (const c of res.body) {
      size += c.length;
      if (size > MAX_BYTES) throw Object.assign(new Error('Het antwoord van de site is te groot.'), { friendly: true });
      chunks.push(c);
    }
    return { url: res.url || url, text: decode(Buffer.concat(chunks), res.headers.get('content-type') || '') };
  } catch (err) {
    if (ctl.signal.aborted && !err.friendly) throw new Error('De site reageert niet op tijd.');
    if (err.status || err.friendly) throw err;
    throw Object.assign(new Error('De site is niet bereikbaar.'), { cause: err });
  } finally {
    clearTimeout(timer);
    ctl.abort();
  }
}

module.exports = { fetchText, parseUrl };
