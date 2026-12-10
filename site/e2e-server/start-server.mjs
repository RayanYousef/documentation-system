// Starts the docs server for the browser tests in this folder: a temporary data folder with two users (an
// editor and a viewer), the site built with platform.server.config.js on the first start, and saves written to
// this repository's site/docs without a commit (the test puts the files back afterwards).
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { main, upsertUser } from '../../services/server/dist/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.resolve(here, '..');
const port = Number(process.env.E2E_SERVER_PORT ?? 3220);
const data = await mkdtemp(path.join(tmpdir(), 'docs-server-e2e-'));
await upsertUser(path.join(data, 'users.json'), { email: 'mira@example.com', name: 'Mira Okonkwo', role: 'editor', password: 'editor password' });
await upsertUser(path.join(data, 'users.json'), { email: 'vera@example.com', name: 'Vera Viewer', role: 'viewer', password: 'viewer password' });
const config = path.join(data, 'server.config.json');
await writeFile(config, JSON.stringify({ rows: [
  { id: 'http', plugin: 'http-server', config: { port, host: '127.0.0.1' } },
  { id: 'sessions', plugin: 'sessions', config: { secretFile: 'session-secret' } },
  { id: 'events', plugin: 'events' },
  { id: 'password', plugin: 'auth-password', config: { usersFile: 'users.json' } },
  { id: 'content', plugin: 'content-local', config: { siteDir, commit: 'none' } },
  { id: 'comments', plugin: 'comments-local', config: { siteDir, commit: 'none' } },
  { id: 'content-api', plugin: 'content-api', config: { readers: 'public', publish: false } },
  { id: 'comments-api', plugin: 'comments-api' },
  { id: 'site', plugin: 'site', config: { dir: 'site-build', basePath: '/', title: 'Skyforge Documentation' } },
  { id: 'builder', plugin: 'site-builder', config: { siteDir, outDir: 'site-build', delayMs: 500, env: { PLATFORM_CONFIG: 'platform.server.config.js', PLATFORM_SITE_URL: `http://127.0.0.1:${port}` } } },
] }, null, 2));

const run = (command, opts) => new Promise((resolve) => {
  const child = spawn(command[0], command.slice(1), { cwd: opts.cwd, env: { ...process.env, ...opts.env }, shell: process.platform === 'win32' });
  let output = '';
  const keep = (b) => { output = (output + b.toString('utf8')).slice(-20000); };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  child.on('close', (code) => resolve({ code: code ?? 1, output }));
});

const result = await main(['start', '--config', config], {
  env: process.env, fetch: globalThis.fetch.bind(globalThis), now: () => Date.now(), log: (l) => console.log(l), run,
  readSecret: async () => { throw new Error('not interactive'); },
});
if (!result.started) process.exit(result.code);
console.log(`DATA ${data}`);
