// Scans the built extension for things the Chrome Web Store rejects or that
// would break DocDrop's privacy promise. Run after `npm run build`.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
if (!existsSync(dist)) {
  console.error('No dist folder. Run `npm run build` first.');
  process.exit(1);
}

const problems = [];
const warnings = [];
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// 1. The manifest: no remote code, no eval, nothing unexpected.
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const csp = manifest.content_security_policy?.extension_pages || '';
const scriptSrc = (csp.match(/script-src[^;]*/)?.[0] || '').split(/\s+/).slice(1);
const okSources = ["'self'", "'wasm-unsafe-eval'"];
if (scriptSrc.some((src) => !okSources.includes(src))) {
  problems.push(`manifest.json: script-src must only allow the extension's own files (found "${csp}")`);
}
const allowed = ['downloads', 'storage', 'activeTab'];
for (const perm of manifest.permissions || []) {
  if (!allowed.includes(perm)) problems.push(`manifest.json: unexpected permission "${perm}". Add it to scripts/check-dist.mjs only if it is really needed.`);
}
for (const perm of [...(manifest.optional_permissions || []), ...(manifest.optional_host_permissions || [])]) {
  problems.push(`manifest.json: optional permission "${perm}". Asking users for new permissions switches DocDrop off until they accept; avoid it.`);
}
for (const host of manifest.host_permissions || []) {
  if (host !== 'file:///*') problems.push(`manifest.json: unexpected host permission "${host}"`);
}
if (manifest.web_accessible_resources) warnings.push('manifest.json: web_accessible_resources lets websites load DocDrop files. Check this is intended.');

// 2. Pages, styles and scripts: nothing loaded from the internet.
const remote = [
  [/<script[^>]+src=["']\s*(https?:)?\/\//gi, 'a <script> loaded from the internet'],
  [/<link[^>]+href=["']\s*(https?:)?\/\/[^"']+["'][^>]*>/gi, 'a stylesheet or font loaded from the internet'],
  [/@import\s+(url\()?["']?\s*(https?:)?\/\//gi, 'a CSS @import from the internet'],
  [/importScripts\(\s*["'`]https?:/g, 'importScripts() from the internet'],
  [/\bimport\(\s*["'`]https?:/g, 'a dynamic import() from the internet']
];
for (const file of walk(dist)) {
  const ext = extname(file);
  if (!['.html', '.css', '.js', '.mjs'].includes(ext)) continue;
  const text = readFileSync(file, 'utf8');
  for (const [re, what] of remote) {
    re.lastIndex = 0;
    const m = re.exec(text);
    if (m) problems.push(`${relative(dist, file)}: ${what}: ${m[0].slice(0, 120)}`);
  }
  if (ext === '.css') {
    const fonts = text.match(/url\(\s*["']?https?:\/\/[^)]+\)/g);
    if (fonts) warnings.push(`${relative(dist, file)}: CSS points at ${fonts.length} web address(es), e.g. ${fonts[0].slice(0, 100)}. These will not load; bundle them or remove them.`);
  }
}

for (const w of warnings) console.warn('warning: ' + w);
if (problems.length) {
  console.error('\nThe built extension has problems:\n' + problems.map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
console.log(`dist check passed (${walk(dist).length} files, ${warnings.length} warning(s)).`);
