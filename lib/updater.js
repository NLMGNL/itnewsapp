'use strict';
// Zoekt op GitHub naar een nieuwere versie en downloadt de DMG daarvan.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'NLMGNL/itnewsapp';
const LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;

function newer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

function pick(release, current, arch) {
  const m = /^v?(\d+\.\d+\.\d+)$/.exec(release.tag_name || '');
  if (!m || !newer(m[1], current)) return { available: false };
  const asset = (release.assets || []).find((a) => a.name.endsWith(`-${arch}.dmg`));
  const sha = asset && /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '');
  if (!sha) return { available: false, pending: true, version: m[1] };
  return { available: true, version: m[1], name: path.basename(asset.name), url: asset.browser_download_url, sha256: sha[1].toLowerCase() };
}

async function check(current, arch, fetchImpl) {
  const res = await fetchImpl(LATEST, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ITNewsApp' }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return { available: false }; // nog geen release
  if (!res.ok) throw new Error(`GitHub antwoordt met fout ${res.status}.`);
  return pick(await res.json(), current, arch);
}

async function download(info, dir, fetchImpl, onProgress) {
  const res = await fetchImpl(info.url, { headers: { 'User-Agent': 'ITNewsApp' } });
  if (!res.ok) throw new Error(`Downloaden mislukt (fout ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || 0;
  const file = path.join(dir, info.name);
  const tmp = `${file}.download`;
  const hash = crypto.createHash('sha256');
  const out = await fs.promises.open(tmp, 'w');
  try {
    let done = 0;
    for await (const chunk of res.body) {
      hash.update(chunk);
      await out.writeFile(chunk);
      done += chunk.length;
      if (total) onProgress(Math.floor((done / total) * 100));
    }
    await out.close();
    if (hash.digest('hex') !== info.sha256) throw new Error('De download is beschadigd en wordt niet gebruikt.');
    await fs.promises.rename(tmp, file);
    return file;
  } catch (err) {
    await out.close().catch(() => {});
    await fs.promises.rm(tmp, { force: true });
    throw err;
  }
}

module.exports = { check, download, pick, newer };
