// Serves the built Docusaurus site, optionally only to signed-in people, and rebuilds it after a change.
import { createReadStream } from 'node:fs';
import { rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from '@platform/kernel';
import { bool, configObject, int, pathIn, str, strList } from '../config.js';
import { requestToken, sendJson } from '../http.js';
import { loginPage } from '../loginPage.js';
import type { World } from '../world.js';
import '../services.js';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.fbx': 'application/octet-stream', '.bin': 'application/octet-stream',
  '.map': 'application/json; charset=utf-8', '.pdf': 'application/pdf',
};

const isFile = (p: string) => stat(p).then((s) => s.isFile(), () => false);

/** Brand artwork shown on the sign-in screen before a visitor has a session. */
const SIGNIN_BRAND_ASSETS = new Set(['img/logo.png', 'img/favicon.png', 'img/oxi-signin.webp']);

/** The file a URL path names inside `root`, or null. Never a path outside `root`. */
export async function resolveStatic(root: string, urlPath: string): Promise<string | null> {
  let rel: string;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  if (rel.includes('\0')) return null;
  const abs = path.resolve(root, `.${path.posix.normalize(`/${rel}`)}`);
  if (abs !== root && !abs.startsWith(`${root}${path.sep}`)) return null;
  for (const candidate of [abs, path.join(abs, 'index.html'), `${abs}.html`]) if (await isFile(candidate)) return candidate;
  return null;
}

interface SiteConfig { dir: string; basePath: string; private: boolean; title: string }

export function sitePlugin(world: World): Plugin<SiteConfig> {
  return {
    name: 'site',
    requires: ['routes', 'sessions', 'signInMethods'],
    parseConfig(raw) {
      const o = configObject(raw, 'site', ['dir', 'basePath', 'private', 'title']);
      const basePath = str(o, 'basePath', 'site', '/');
      if (!basePath.startsWith('/') || !basePath.endsWith('/')) throw new Error('site: "basePath" must start and end with "/"');
      return { dir: pathIn(world.baseDir, str(o, 'dir', 'site')), basePath, private: bool(o, 'private', 'site', false), title: str(o, 'title', 'site', 'Documentation') };
    },
    apply(ctx, config) {
      const sessions = ctx.get('sessions');
      const methods = ctx.get('signInMethods');
      ctx.effect(() => ctx.get('routes').register({
        id: 'site:files', method: 'GET', path: '/*',
        async handle(req, res, url) {
          if (url.pathname === '/' && config.basePath !== '/') { res.writeHead(302, { Location: config.basePath }); res.end(); return; }
          if (!url.pathname.startsWith(config.basePath)) { sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `The docs live under ${config.basePath}` } }); return; }
          const relPath = url.pathname.slice(config.basePath.length);
          const isBrandAsset = SIGNIN_BRAND_ASSETS.has(relPath);
          if (config.private && !isBrandAsset && !sessions.verify(requestToken(req))) {
            res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(loginPage({ title: config.title, basePath: config.basePath, methods: methods.list().map((m) => ({ id: m.id, ...m.publicInfo })) }));
            return;
          }
          const file = await resolveStatic(config.dir, relPath);
          const target = file ?? (isBrandAsset ? null : await resolveStatic(config.dir, '404.html'));
          if (!target) { sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `No file at ${url.pathname}, and the site has no build in ${config.dir} yet` } }); return; }
          const type = TYPES[path.extname(target).toLowerCase()] ?? 'application/octet-stream';
          // Private docs must not stay in shared caches; built assets have hashed names and may be cached by the browser.
          const cache = config.private ? 'private, no-cache' : (/\.(js|css|woff2?)$/.test(target) && target.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
          res.writeHead(file ? 200 : 404, { 'Content-Type': type, 'Cache-Control': cache });
          createReadStream(target).on('error', () => res.destroy()).pipe(res);
        },
      }));
    },
  };
}

interface BuilderConfig { siteDir: string; outDir: string; command: string[]; delayMs: number; env: Record<string, string>; buildOnStart: boolean }

type BuildState = { state: 'idle' | 'waiting' | 'building'; lastBuiltAt: string | null; lastError: string | null };

/**
 * Rebuilds the site after content changed (waits `delayMs` so several saves make one build), into a fresh
 * folder that replaces `outDir` only when the build succeeded. GET /api/site/build tells the state.
 */
export function siteBuilderPlugin(world: World): Plugin<BuilderConfig> {
  return {
    name: 'site-builder',
    requires: ['routes', 'contentChanged'],
    parseConfig(raw) {
      const o = configObject(raw, 'site-builder', ['siteDir', 'outDir', 'command', 'delayMs', 'env', 'buildOnStart']);
      const command = strList(o, 'command', 'site-builder');
      const env = o['env'] === undefined ? {} : configObject(o['env'], 'site-builder: env', Object.keys(o['env'] as object));
      if (Object.values(env).some((v) => typeof v !== 'string')) throw new Error('site-builder: every "env" value must be a string');
      return {
        siteDir: pathIn(world.baseDir, str(o, 'siteDir', 'site-builder')),
        outDir: pathIn(world.baseDir, str(o, 'outDir', 'site-builder')),
        command: command.length ? command : ['npm', 'run', 'build', '--'],
        delayMs: int(o, 'delayMs', 'site-builder', 3000, 0, 600000),
        env: env as Record<string, string>,
        buildOnStart: bool(o, 'buildOnStart', 'site-builder', true),
      };
    },
    apply(ctx, c) {
      const status: BuildState = { state: 'idle', lastBuiltAt: null, lastError: null };
      let timer: ReturnType<typeof setTimeout> | null = null;
      let again = false;
      let running: Promise<void> | null = null;
      let stopped = false;

      const build = async (): Promise<void> => {
        status.state = 'building';
        const next = `${c.outDir}.next`;
        await rm(next, { recursive: true, force: true });
        const result = await world.run([...c.command, '--out-dir', next], { cwd: c.siteDir, env: { ...c.env, PLATFORM_BUILD_SHA: `server-${world.now()}` } });
        if (result.code !== 0) {
          status.lastError = `The site build failed (exit ${result.code}): ${failureSummary(result.output)}`;
          world.log(status.lastError);
          return;
        }
        const old = `${c.outDir}.old`;
        await rm(old, { recursive: true, force: true });
        await rename(c.outDir, old).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; });
        await rename(next, c.outDir);
        await rm(old, { recursive: true, force: true });
        status.lastBuiltAt = new Date(world.now()).toISOString();
        status.lastError = null;
        world.log(`Site rebuilt into ${c.outDir}`);
      };
      const run = (): void => {
        timer = null;
        if (running) { again = true; return; }
        running = build()
          .catch((e: Error) => { status.lastError = `The site build failed: ${e.message}`; world.log(status.lastError); })
          .finally(() => {
            running = null;
            status.state = 'idle';
            if (again && !stopped) { again = false; schedule(); }
          });
      };
      const schedule = (): void => {
        if (stopped) return;
        status.state = running ? 'building' : 'waiting';
        if (timer) clearTimeout(timer);
        timer = setTimeout(run, c.delayMs);
      };

      // Every change rebuilds: pages, assets, versions, and comments (the build publishes the comment files).
      ctx.effect(() => ctx.get('contentChanged').on(() => schedule()));
      // No build yet (a first start): make one, so the site has something to serve.
      if (c.buildOnStart) void isFile(path.join(c.outDir, 'index.html')).then((built) => { if (!built) { world.log(`No site build in ${c.outDir} yet; building it now.`); schedule(); } });
      ctx.effect(() => () => { stopped = true; if (timer) clearTimeout(timer); return running ?? undefined; });
      ctx.effect(() => ctx.get('routes').register({
        id: 'site:build-status', method: 'GET', path: '/api/site/build',
        handle(_req, res) { sendJson(res, 200, status); },
      }));
    },
  };
}

/** The lines of a failed build that name the cause: the error lines when there are any, otherwise the last lines. */
export function failureSummary(output: string): string {
  const lines = output.split('\n').map((l) => l.trim()).filter(Boolean);
  const errors = lines.filter((l) => /\[ERROR\]|^\w*Error\b|error TS\d+/.test(l)).slice(0, 4);
  return (errors.length ? errors : lines.slice(-5)).join(' | ');
}
