'use strict';
// Bouwt release/News-Update-App-<versie>-<arm64|x64>.dmg op Linux.
// Nodig: genisoimage en rcodesign (cargo install apple-codesign).
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createDmg } = require('./udif');
const { version, productName } = require('../package.json');

const root = path.join(__dirname, '..');
const release = path.join(root, 'release');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });

const README = `Installeren
===========
1. Sleep News & Update App naar Applications (Programma's).
2. Open de app. macOS blokkeert hem de eerste keer, omdat hij niet bij Apple is aangemeld.
3. Ga naar Systeeminstellingen > Privacy en beveiliging en klik onderaan op 'Open toch'.

Had je IT News App al? Dan is dit de opvolger. Je bronnen en artikelen blijven bewaard.
Sluit IT News App en verwijder hem uit Applications; je hebt hem niet meer nodig.
`;

fs.rmSync(release, { recursive: true, force: true });
run('npx', ['electron-builder', '--mac', 'dir', '--arm64', '--x64', '--publish', 'never']);

for (const [arch, dir] of [['arm64', 'mac-arm64'], ['x64', 'mac']]) {
  const app = path.join(release, dir, `${productName}.app`);
  // Handtekening zonder certificaat: Apple-chips starten geen app zonder geldige handtekening.
  run('rcodesign', ['sign', app]);
  const stage = path.join(release, `dmg-${arch}`);
  fs.mkdirSync(stage);
  fs.renameSync(app, path.join(stage, path.basename(app)));
  fs.symlinkSync('/Applications', path.join(stage, 'Applications'));
  fs.writeFileSync(path.join(stage, 'Lees mij.txt'), README);
  const iso = path.join(release, `${arch}.iso`);
  run('genisoimage', ['-quiet', '-D', '-R', '-l', '-no-pad', '-V', productName, '-uid', '0', '-gid', '0', '-o', iso, stage]);
  createDmg(iso, path.join(release, `News-Update-App-${version}-${arch}.dmg`));
  fs.rmSync(iso);
}
