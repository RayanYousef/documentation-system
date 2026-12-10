// The docs server's entry point. The catalog below is the ONLY place that names the plugin implementations;
// which of them run, and with what settings, is decided by the rows of the config file.
//   docs-server start --config server.config.json [--patch more.json ...]
//   docs-server add-user --users <file> --email <email> --name <name> --role editor|viewer
//   docs-server rows --config server.config.json [--patch more.json ...]   (prints the composed rows)
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { applyPatches, boot, resolveRows, type App, type PatchItem, type Plugin, type RowSpec } from '@platform/kernel';
import { googleAuthPlugin, passwordAuthPlugin } from './plugins/auth.js';
import { commentsApiPlugin, contentApiPlugin } from './plugins/api.js';
import { eventsPlugin, httpServerPlugin, sessionsPlugin } from './plugins/core.js';
import { siteBuilderPlugin, sitePlugin } from './plugins/site.js';
import { githubCommentsPlugin, githubContentPlugin, localCommentsPlugin, localContentPlugin } from './plugins/storage.js';
import { upsertUser } from './users.js';
import type { World } from './world.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the catalog holds plugins of many config types
export function catalog(world: World): Record<string, Plugin<any>> {
  return {
    'http-server': httpServerPlugin(world),
    sessions: sessionsPlugin(world),
    events: eventsPlugin(world),
    'auth-password': passwordAuthPlugin(world),
    'auth-google': googleAuthPlugin(world),
    'content-local': localContentPlugin(world),
    'content-github': githubContentPlugin(world),
    'comments-local': localCommentsPlugin(world),
    'comments-github': githubCommentsPlugin(world),
    'content-api': contentApiPlugin(),
    'comments-api': commentsApiPlugin(),
    site: sitePlugin(world),
    'site-builder': siteBuilderPlugin(world),
  };
}

export class UsageError extends Error {}

/** Parses `--name value` pairs; a flag may repeat (`--patch a --patch b`). Unknown flags are an error. */
export function parseFlags(args: readonly string[], allowed: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i]!;
    const value = args[i + 1];
    if (!flag.startsWith('--') || !allowed.includes(flag.slice(2))) throw new UsageError(`Unknown option ${flag}. Options: ${allowed.map((a) => `--${a}`).join(', ')}`);
    if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} needs a value`);
    out.set(flag.slice(2), [...(out.get(flag.slice(2)) ?? []), value]);
  }
  return out;
}

const one = (flags: Map<string, string[]>, name: string): string => {
  const v = flags.get(name);
  if (!v?.length) throw new UsageError(`--${name} is required`);
  if (v.length > 1) throw new UsageError(`--${name} is given more than once`);
  return v[0]!;
};

async function readJsonFile(file: string): Promise<unknown> {
  let text: string;
  try { text = await readFile(file, 'utf8'); } catch (e) { throw new UsageError(`Cannot read ${file}: ${(e as Error).message}`); }
  try { return JSON.parse(text); } catch (e) { throw new UsageError(`${file} is not JSON: ${(e as Error).message}`); }
}

/** The rows of a config file ({"rows": [...]}) with every patch file ({"patch": [...]}) applied in order. */
export async function composeRows(configFile: string, patchFiles: readonly string[]): Promise<RowSpec[]> {
  const base = (await readJsonFile(configFile)) as { rows?: unknown };
  if (!base || typeof base !== 'object' || !Array.isArray(base.rows) || Object.keys(base).some((k) => k !== 'rows' && k !== '$comment')) {
    throw new UsageError(`${configFile}: expected {"rows": [ {"id", "plugin", "config"?, "disabled"?}, ... ]}`);
  }
  const layers: PatchItem[][] = [];
  for (const f of patchFiles) {
    const p = (await readJsonFile(f)) as { patch?: unknown };
    if (!p || typeof p !== 'object' || !Array.isArray(p.patch)) throw new UsageError(`${f}: expected {"patch": [...]}`);
    layers.push(p.patch as PatchItem[]);
  }
  return applyPatches(base.rows as RowSpec[], ...layers);
}

export interface Started { app: App; url: string }

/** Starts the server described by the config file. Relative paths in it are resolved against its folder. */
export async function start(configFile: string, patchFiles: readonly string[], world: Omit<World, 'baseDir'>): Promise<Started> {
  const abs = path.resolve(configFile);
  const rows = await composeRows(abs, patchFiles.map((p) => path.resolve(p)));
  const app = await boot(resolveRows(rows, catalog({ ...world, baseDir: path.dirname(abs) })));
  const url = app.get('listener').url;
  for (const s of app.status()) world.log(`  ${s.id.padEnd(16)} ${s.state}${s.waitingFor.length ? ` (waits for ${s.waitingFor.join(', ')})` : ''}`);
  world.log(`Docs server listening on ${url}`);
  return { app, url };
}

export interface MainWorld extends Omit<World, 'baseDir'> {
  /** Asks for a line of input (the password of add-user when it is not in the environment). */
  readSecret(prompt: string): Promise<string>;
}

/** Runs one command. Resolves the exit code and, for `start`, the running app (stopped by the caller). */
export async function main(argv: readonly string[], world: MainWorld): Promise<{ code: number; started?: Started }> {
  const [command, ...rest] = argv;
  try {
    switch (command) {
      case 'start': {
        const flags = parseFlags(rest, ['config', 'patch']);
        return { code: 0, started: await start(one(flags, 'config'), flags.get('patch') ?? [], world) };
      }
      case 'rows': {
        const flags = parseFlags(rest, ['config', 'patch']);
        world.log(JSON.stringify(await composeRows(path.resolve(one(flags, 'config')), (flags.get('patch') ?? []).map((p) => path.resolve(p))), null, 2));
        return { code: 0 };
      }
      case 'add-user': {
        const flags = parseFlags(rest, ['users', 'email', 'name', 'role']);
        const role = one(flags, 'role');
        if (role !== 'editor' && role !== 'viewer') throw new UsageError('--role must be editor or viewer');
        const password = world.env['DOCS_NEW_PASSWORD'] ?? (await world.readSecret(`Password for ${one(flags, 'email')}: `));
        const result = await upsertUser(path.resolve(one(flags, 'users')), { email: one(flags, 'email'), name: one(flags, 'name'), role, password });
        world.log(`User ${one(flags, 'email')} ${result}.`);
        return { code: 0 };
      }
      default:
        throw new UsageError(`Unknown command "${command ?? ''}". Commands: start, rows, add-user`);
    }
  } catch (e) {
    const cause = (e as { cause?: unknown }).cause;
    world.log(`Error: ${(e as Error).message}${cause instanceof Error ? `\n  because: ${cause.message}` : ''}`);
    return { code: e instanceof UsageError ? 2 : 1 };
  }
}
