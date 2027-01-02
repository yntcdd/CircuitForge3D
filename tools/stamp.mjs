// Gives every script and style sheet an address that changes with its content, so a browser never puts an old copy of one file
// next to a new copy of another ("x is not a function"). Run it after changing anything in web/js, web/landing or a style sheet:
//   node tools/stamp.mjs
// It also writes web/offline.json, the list of files that the editor saves for use without internet.
// `firebase deploy` runs it by itself. In the code, imports are written without a version: './robot.js'.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const read = f => readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), rel = f => relative(WEB, f).replaceAll('\\', '/');
const hashes = new Map();
const hash = f => { if (!hashes.has(f)) hashes.set(f, createHash('sha256').update(read(f)).digest('hex').slice(0, 8)); return hashes.get(f); };

/** the files a script imports, also the ones it only imports when they are needed */
const FROM = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+?\.js)(\?v=[^'"]*)?['"]/g;
const known = new Map(), old = [];
function imports(f) {
  if (known.has(f)) return known.get(f);
  const out = [], code = read(f);
  known.set(f, out);
  if (rel(f).startsWith('vendor/')) return out;
  for (const [, path, v] of code.matchAll(FROM)) {
    const to = resolve(dirname(f), path);
    if (v) old.push(`${rel(f)}: ${path}${v}`);
    if (!existsSync(to)) throw new Error(`${rel(f)} imports ${path}, which is not there`);
    out.push(to);
  }
  if (rel(f) === 'js/i18n.js') for (const p of readdirSync(join(WEB, 'js/i18n'))) if (p.endsWith('.js')) out.push(join(WEB, 'js/i18n', p));
  return out;
}

let changed = 0;
for (const page of readdirSync(WEB).filter(f => f.endsWith('.html'))) {
  const file = join(WEB, page), was = readFileSync(file, 'utf8'), crlf = was.includes('\r\n');
  let html = was.replace(/\r\n/g, '\n');
  const start = [];
  html = html.replace(/(<link rel="stylesheet" href="|<script\b[^>]*? src=")(?!https?:|\/\/)([^"?]+)(?:\?v=[^"]*)?"/g, (all, head, path) => {
    const f = join(WEB, path);
    if (!existsSync(f)) throw new Error(`${page} uses ${path}, which is not there`);
    if (path.endsWith('.js')) start.push(f);
    return `${head}${path}?v=${hash(f)}"`;
  });
  for (const [, path] of html.matchAll(FROM)) start.push(resolve(WEB, path));
  if (!start.length) continue;
  const all = new Set(), todo = start.flatMap(f => (html.includes(`from './${rel(f)}'`) ? [f] : imports(f)));
  while (todo.length) { const f = todo.pop(); if (all.has(f)) continue; all.add(f); todo.push(...imports(f)); }
  const map = { three: './vendor/three/build/three.module.js', 'three/addons/': './vendor/three/addons/' };
  for (const f of [...all].map(rel).sort()) map[`./${f}`] = `./${f}?v=${hash(join(WEB, ...f.split(posix.sep)))}`;
  const block = `<script type="importmap">${JSON.stringify({ imports: map })}</script>`, there = /<script\s+type="importmap">[\s\S]*?<\/script>/;
  html = there.test(html) ? html.replace(there, () => block) : html.replace('</head>', () => `  ${block}\n</head>`);
  if (crlf) html = html.replace(/\n/g, '\r\n');
  if (html !== was) { writeFileSync(file, html); changed++; console.log(`${page}: ${all.size} scripts`); }
}
// offline.json: every file of the site with a fingerprint and its size, for js/offline.js, which saves them in the browser
{
  const files = {}, skip = /^(offline\.json|sw\.js|robots\.txt|google[^/]*\.html)$|(^|\/)(\.|LICENSE)|^vendor\/webllm\/|\/og\.png$/, text = /\.(html|js|css|json|svg|webmanifest)$/;
  const walk = dir => { for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const f = join(dir, e.name); if (e.isDirectory()) walk(f); else if (!skip.test(rel(f))) { const data = text.test(f) ? Buffer.from(read(f)) : readFileSync(f); files[rel(f)] = [createHash('sha256').update(data).digest('hex').slice(0, 8), data.length]; } } };
  walk(WEB);
  const file = join(WEB, 'offline.json'), now = `{"files":{\n${Object.entries(files).map(([p, v]) => `${JSON.stringify(p)}:${JSON.stringify(v)}`).join(',\n')}\n}}\n`;
  if (!existsSync(file) || read(file) !== now) { writeFileSync(file, now); changed++; console.log(`offline.json: ${Object.keys(files).length} files, ${(Object.values(files).reduce((n, v) => n + v[1], 0) / 1e6).toFixed(0)} MB`); }
}
if (old.length) { console.error('Take the version out of these imports, or the file loads twice:\n  ' + old.join('\n  ')); process.exit(1); }
console.log(changed ? `${changed} pages updated` : 'everything was up to date');
