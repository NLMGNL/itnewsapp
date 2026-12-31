const fs=require('fs');const {createDmg}=require('../scripts/udif');
const iso=process.argv[2];createDmg(iso,'out/a-huidig.dmg');
function rewrite(src,dst,fx,fm){const b=fs.readFileSync(src);const k=Buffer.from(b.subarray(-512));const off=Number(k.readBigUInt64BE(216)),len=Number(k.readBigUInt64BE(224));let x=b.subarray(off,off+len).toString();
 if(fm)x=x.replace(/<data>(.*?)<\/data>/,(m,d)=>{const t=Buffer.from(d,'base64');fm(t);return `<data>${t.toString('base64')}</data>`});
 x=fx(x);const xb=Buffer.from(x);k.writeBigUInt64BE(BigInt(xb.length),224);fs.writeFileSync(dst,Buffer.concat([b.subarray(0,off),xb,k]));}
const plst=x=>x.replace('</dict></array></dict></dict></plist>',`</dict></array><key>plst</key><array><dict><key>Attributes</key><string>0x0050</string><key>Data</key><data>${Buffer.alloc(1032).toString('base64')}</data><key>ID</key><string>0</string><key>Name</key><string></string></dict></array></dict></dict></plist>`);
const pretty=x=>x.replace(/></g,'>\n<');
rewrite('out/a-huidig.dmg','out/b-plst.dmg',plst);
rewrite('out/a-huidig.dmg','out/c-pretty.dmg',pretty);
rewrite('out/a-huidig.dmg','out/d-plst-pretty.dmg',x=>pretty(plst(x)));
rewrite('out/a-huidig.dmg','out/e-desc.dmg',x=>pretty(plst(x)),t=>t.writeUInt32BE(0xfffffffe,36));
fs.copyFileSync(iso,'out/f-raw.dmg');fs.copyFileSync(iso,'out/g.iso');
