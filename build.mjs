import { cp,mkdir,rm,readFile,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const base=fileURLToPath(new URL('.',import.meta.url));
const src=path.join(base,'src'), out=path.join(base,'dist');
const files=['assets/art','assets/type','assets/room-tone.m4a','assets/seal.svg','room.js','room.css'];
const shell=await readFile(path.join(src,'index.html'),'utf8');
await rm(out,{recursive:true,force:true});
await mkdir(path.join(out,'assets'),{recursive:true});
for (const item of files) await cp(path.join(src,item),path.join(out,item),{recursive:true});
for (const id of ['','a','b','c']){
  await mkdir(path.join(out,id),{recursive:true});
  await writeFile(path.join(out,id,'index.html'),shell.replaceAll('__BASE__',id?'../':'./').replaceAll('__ID__',id||'a'));
}
