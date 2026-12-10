import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(root, 'src');
const output = path.join(root, 'dist');
await mkdir(output, { recursive: true });
for (const entry of ['assets', 'room.css', 'room.js', 'world-model.js', 'depth.js', 'walk.js']) {
  await cp(path.join(source, entry), path.join(output, entry), { recursive: true });
}
const template = await readFile(path.join(source, 'index.html'), 'utf8');
for (const ending of ['', 'a', 'b']) {
  const directory = path.join(output, ending);
  const html = template.replaceAll('__BASE__', ending ? '../' : './').replaceAll('__HERO__', ending === 'b' ? 'b-room' : 'a-room');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), html);
}
