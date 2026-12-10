// Writes the files the site fetches at runtime into static/platform/: the components list, the version list
// and one search index per docs version.
// Runs as `prebuild`/`prestart`. Importable for tests; executes when run directly.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSearchIndex, readDocs } from '@platform/content/node';

export async function buildPlatformArtifacts(siteDir) {
  const out = path.join(siteDir, 'static', 'platform');
  await mkdir(out, { recursive: true });
  const written = [];
  const put = async (name, text) => { await writeFile(path.join(out, name), text); written.push(name); };

  await put('components.json', await readFile(path.join(siteDir, 'components.json'), 'utf8'));
  const versions = JSON.parse(await readFile(path.join(siteDir, 'versions.json'), 'utf8'));
  await put('versions.json', JSON.stringify({ current: 'Latest', versions }, null, 2) + '\n');

  const bundles = [['current', path.join(siteDir, 'docs')], ...versions.map((v) => [v, path.join(siteDir, 'versioned_docs', `version-${v}`)])];
  for (const [id, dir] of bundles) {
    await put(`search-index-${id}.json`, JSON.stringify(await buildSearchIndex(await readDocs(dir))));
  }
  return written;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const written = await buildPlatformArtifacts(siteDir);
  console.log(`platform artifacts: ${written.join(', ')}`);
}
