// Génère dist/sw.js : précache versionné de tous les fichiers de dist (même origine uniquement).
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(dist);
const hash = createHash('sha256');
const urls = [];
for (const p of files.sort()) {
  const rel = '/' + relative(dist, p).split(sep).join('/');
  if (rel === '/sw.js' || rel.endsWith('.map') || rel === '/404.html') continue;
  hash.update(rel); hash.update(readFileSync(p));
  urls.push(rel === '/index.html' ? '/' : rel.replace(/\.html$/, ''));
}
const version = hash.digest('hex').slice(0, 12);
const tpl = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
const out = tpl.replace('__VERSION__', version).replace('__URLS__', JSON.stringify(urls));
writeFileSync(join(dist, 'sw.js'), out);
console.log(`sw.js: version ${version}, ${urls.length} fichiers`);
