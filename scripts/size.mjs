// Prints the gzip size of every built file and fails when a budget from SPEC §3.3 is exceeded.
// Usage: npm run build && npm run size
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const KB = 1024;
export const BUDGETS = { initial: 250 * KB, tool: 60 * KB, learn: 40 * KB, total: 700 * KB };

/**
 * Groups built files into budget groups using the Vite manifest.
 * @param {Record<string, {file: string, src?: string, isEntry?: boolean, isDynamicEntry?: boolean, imports?: string[], css?: string[]}>} manifest
 * @param {Record<string, number>} gzipBytes gzip size per file path relative to dist/
 */
export function evaluate(manifest, gzipBytes) {
  const closure = (chunk, files = new Set()) => {
    for (const file of [chunk.file, ...(chunk.css ?? [])]) files.add(file);
    for (const key of chunk.imports ?? []) {
      const dep = manifest[key];
      if (dep && !files.has(dep.file)) closure(dep, files);
    }
    return files;
  };
  const sum = (files) => [...files].reduce((total, file) => total + (gzipBytes[file] ?? 0), 0);

  // Initial load = HTML + entry + its static imports + the lazily loaded 3D runtime (three.js,
  // scene, modes), which every tool needs (SPEC §3.3, docs/DECISIONS.md).
  const initial = new Set(['index.html']);
  for (const chunk of Object.values(manifest)) {
    const runtime = chunk.src?.startsWith('src/scene/') || chunk.src?.startsWith('src/modes/');
    if (chunk.isEntry || (chunk.isDynamicEntry && runtime)) {
      closure(chunk, initial);
    }
  }

  const groups = [{ name: 'initial', bytes: sum(initial), budget: BUDGETS.initial }];
  for (const chunk of Object.values(manifest)) {
    if (!chunk.isDynamicEntry || !chunk.src) continue;
    const own = [...closure(chunk)].filter((file) => !initial.has(file));
    const tool = /^src\/tools\/([^/]+)\//.exec(chunk.src);
    if (tool) groups.push({ name: `tool:${tool[1]}`, bytes: sum(own), budget: BUDGETS.tool });
    else if (chunk.src.startsWith('src/learn/'))
      groups.push({ name: `learn:${chunk.src}`, bytes: sum(own), budget: BUDGETS.learn });
  }
  const total = Object.values(gzipBytes).reduce((a, b) => a + b, 0);
  groups.push({ name: 'total', bytes: total, budget: BUDGETS.total });
  return groups.map((group) => ({ ...group, ok: group.bytes <= group.budget }));
}

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '.vite' ? [] : listFiles(path);
    return [path];
  });
}

function main() {
  const dist = 'dist';
  const manifestPath = join(dist, '.vite', 'manifest.json');
  if (!existsSync(manifestPath)) {
    console.error('dist/.vite/manifest.json not found. Run `npm run build` first.');
    process.exit(1);
  }
  const gzipBytes = {};
  for (const path of listFiles(dist)) {
    const file = relative(dist, path).split(sep).join('/');
    gzipBytes[file] = gzipSync(readFileSync(path), { level: 9 }).length;
  }
  const kb = (bytes) => `${(bytes / KB).toFixed(1).padStart(7)} KB`;

  console.log('gzip size per file:');
  for (const [file, bytes] of Object.entries(gzipBytes).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${kb(bytes)}  ${file}`);
  }
  console.log('\nbudgets:');
  const groups = evaluate(JSON.parse(readFileSync(manifestPath, 'utf8')), gzipBytes);
  for (const group of groups) {
    const mark = group.ok ? 'OK  ' : 'FAIL';
    console.log(`  ${mark} ${group.name.padEnd(28)} ${kb(group.bytes)} / ${kb(group.budget)}`);
  }
  if (groups.some((group) => !group.ok)) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
