// Tijdelijk: bedient de app op een echte Mac en maakt schermafdrukken van elke stijl.
const cp = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sh = (c) => { try { return cp.execSync(c, { encoding: 'utf8', timeout: 60000, stdio: 'pipe' }).trim(); } catch (e) { return 'FOUT ' + (e.stderr || e.message).slice(0, 300); } };
(async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'glas-'));
  const { Db } = require('../lib/db');
  const feed = `<rss version="2.0"><channel><title>Testbron</title>${Array.from({ length: 30 }, (_, i) => `<item><title>Testbericht nummer ${i} over het nieuws</title><guid>${i}</guid><pubDate>${new Date(Date.now() - i * 3e6).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;
  http.createServer((q, r) => r.end(feed)).listen(8097);
  const db = new Db(data + '/nieuws.db'); db.addSource({ url: 'http://localhost:8097/', feedUrl: 'http://localhost:8097/', title: 'Testbron', category: 'Binnenland' }); db.close();
  fs.writeFileSync(data + '/notulen.txt', 'We bespreken de planning voor het nieuwe jaar en de verhuizing van de servers. '.repeat(120));
  sh(`open -a TextEdit ${data}/notulen.txt`); await sleep(5000);
  fs.writeFileSync(data + '/klik.swift', `import CoreGraphics
import Foundation
let a = CommandLine.arguments; let p = CGPoint(x: Double(a[1])!, y: Double(a[2])!)
for t in [CGEventType.mouseMoved, .leftMouseDown, .leftMouseUp] { CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: p, mouseButton: .left)!.post(tap: .cghidEventTap); usleep(150000) }`);
  console.log('swift', sh(`swiftc ${data}/klik.swift -o ${data}/klik`));
  const app = cp.spawn(require('electron'), ['.', '--remote-debugging-port=9333'], { env: { ...process.env, ITNEWS_DATA: data }, stdio: 'inherit' });
  await sleep(9000);
  const tab = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let n = 0; const wait = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (wait[d.id]) wait[d.id](d.result); };
  const js = (expression) => new Promise((r) => { wait[++n] = (x) => r(x.exceptionDetails ? 'FOUT ' + x.exceptionDetails.exception?.description : x.result.value); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
  const shot = (name) => { sh(`screencapture -x ${data}/s.png`); sh(`sips -Z 1100 -s format jpeg -s formatOptions 55 ${data}/s.png --out ${data}/s.jpg`); console.log(`IMG ${name} ${fs.readFileSync(data + '/s.jpg').toString('base64')}`); };
  await js(`window.hits = 0; document.addEventListener('pointerdown', () => { hits++; }, true)`);
  console.log('venster', await js('JSON.stringify([screenX, screenY, innerWidth, innerHeight, screen.width, screen.height])'));
  const click = async (name) => { const [x, y, w, h] = JSON.parse(await js('JSON.stringify([screenX, screenY, innerWidth, innerHeight])')); await js('hits = 0'); sh(`${data}/klik ${x + w - 8} ${y + h * 0.35}`); await sleep(800); console.log('klik op lege plek', name, 'aangekomen:', await js('hits')); };
  const rt = () => js("matchMedia('(prefers-reduced-transparency: reduce)').matches");
  console.log('verminder transparantie:', await rt(), sh('defaults read com.apple.universalaccess reduceTransparency'));
  console.log('gpu:', sh('system_profiler SPDisplaysDataType | head -20'));
  const set = (s, v) => js(`setGlass({ style: '${s}', amount: ${v} }, true).then(() => go({ type: 'all' }))`);
  await set('B', 100); await sleep(1500); shot('voor');
  console.log('uitzetten:', sh('sudo defaults write com.apple.universalaccess reduceTransparency -bool false; defaults write com.apple.universalaccess reduceTransparency -bool false; defaults read com.apple.universalaccess reduceTransparency; killall Dock TextEdit; sleep 2; open -a TextEdit ' + data + '/notulen.txt'));
  await sleep(4000); sh(`osascript -e 'tell application "System Events" to set frontmost of (first process whose unix id is ${app.pid}) to true'`); await sleep(1500);
  console.log('daarna:', await rt());
  for (const [s, v] of [['B', 100], ['B', 60], ['D', 60]]) { await set(s, v); await sleep(1500); shot(s + v); }
  app.kill(); await sleep(500); process.exit();
})().catch((e) => { console.log(e); process.exit(1); });
