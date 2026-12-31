'use strict';
// Verpakt een schijfkopie (ISO) als gecomprimeerde DMG (UDIF/zlib). Zo is er geen Mac nodig om te bouwen.
const fs = require('node:fs');
const zlib = require('node:zlib');

const SECTOR = 512;
const CHUNK = 512 * SECTOR;
const ZLIB = 0x80000005;
const RAW = 1;
const END = 0xffffffff;

function checksum(crc) {
  const b = Buffer.alloc(136);
  b.writeUInt32BE(2, 0); // CRC32
  b.writeUInt32BE(32, 4); // bits
  b.writeUInt32BE(crc, 8);
  return b;
}

function entry(type, sector, sectors, offset, length) {
  const b = Buffer.alloc(40);
  b.writeUInt32BE(type, 0);
  b.writeBigUInt64BE(BigInt(sector), 8);
  b.writeBigUInt64BE(BigInt(sectors), 16);
  b.writeBigUInt64BE(BigInt(offset), 24);
  b.writeBigUInt64BE(BigInt(length), 32);
  return b;
}

function createDmg(isoFile, dmgFile) {
  const size = fs.statSync(isoFile).size;
  if (size % SECTOR) throw new Error('De schijfkopie eindigt niet op een sectorgrens.');
  const sectors = size / SECTOR;
  const src = fs.openSync(isoFile, 'r');
  const out = fs.openSync(dmgFile, 'w');
  const entries = [];
  let offset = 0;
  let plainCrc = 0;
  let dataCrc = 0;
  for (let pos = 0; pos < size; pos += CHUNK) {
    const plain = Buffer.alloc(Math.min(CHUNK, size - pos));
    if (fs.readSync(src, plain, 0, plain.length, pos) !== plain.length) throw new Error('Lezen mislukt.');
    const packed = zlib.deflateSync(plain, { level: 9 });
    const small = packed.length < plain.length;
    const data = small ? packed : plain;
    fs.writeSync(out, data);
    entries.push(entry(small ? ZLIB : RAW, pos / SECTOR, plain.length / SECTOR, offset, data.length));
    plainCrc = zlib.crc32(plain, plainCrc);
    dataCrc = zlib.crc32(data, dataCrc);
    offset += data.length;
  }
  entries.push(entry(END, sectors, 0, offset, 0));

  const mish = Buffer.alloc(64);
  mish.write('mish', 0, 'latin1');
  mish.writeUInt32BE(1, 4);
  mish.writeBigUInt64BE(BigInt(sectors), 16);
  mish.writeUInt32BE(CHUNK / SECTOR + 8, 32); // benodigde buffer
  const n = Buffer.alloc(4);
  n.writeUInt32BE(entries.length);
  const table = Buffer.concat([mish, checksum(plainCrc), n, ...entries]);

  // ID -1 hoort bij een hele schijf zonder partities; met een ander nummer herkent macOS de DMG niet.
  const xml = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>resource-fork</key><dict><key>blkx</key><array><dict>
<key>Attributes</key><string>0x0050</string>
<key>CFName</key><string>whole disk (unknown partition : 0)</string>
<key>Data</key><data>${table.toString('base64')}</data>
<key>ID</key><string>-1</string>
<key>Name</key><string>whole disk (unknown partition : 0)</string>
</dict></array></dict></dict></plist>
`);
  fs.writeSync(out, xml);

  const master = Buffer.alloc(4);
  master.writeUInt32BE(plainCrc);
  const koly = Buffer.alloc(512);
  koly.write('koly', 0, 'latin1');
  koly.writeUInt32BE(4, 4);
  koly.writeUInt32BE(512, 8);
  koly.writeUInt32BE(1, 12);
  koly.writeBigUInt64BE(BigInt(offset), 32); // lengte van de gegevens
  koly.writeUInt32BE(1, 56); // deel 1 van 1
  koly.writeUInt32BE(1, 60);
  require('node:crypto').randomFillSync(koly, 64, 16);
  checksum(dataCrc).copy(koly, 80);
  koly.writeBigUInt64BE(BigInt(offset), 216);
  koly.writeBigUInt64BE(BigInt(xml.length), 224);
  checksum(zlib.crc32(master)).copy(koly, 352);
  koly.writeUInt32BE(1, 488);
  koly.writeBigUInt64BE(BigInt(sectors), 492);
  fs.writeSync(out, koly);
  fs.closeSync(src);
  fs.closeSync(out);
}

module.exports = { createDmg };
