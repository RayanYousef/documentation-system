// The HTTP listener, sessions and the change signal: the parts every docs server has.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Registry, Signal, type Plugin } from '@platform/kernel';
import { configObject, int, pathIn, str, bool } from '../config.js';
import { clearSessionCookie, requestToken, sessionCookie, routeMatches, sendFailure, sendJson, type Route } from '../http.js';
import type { ServerIdentity, SessionService, SignInMethod } from '../services.js';
import type { World } from '../world.js';
import '../services.js';

/** Exact routes win over prefix routes; among prefixes the longest wins. */
function pickRoute(routes: readonly Route[], method: string, pathname: string): Route | undefined {
  const hits = routes.filter((r) => routeMatches(r, method, pathname));
  return hits.sort((a, b) => Number(a.path.endsWith('/*')) - Number(b.path.endsWith('/*')) || b.path.length - a.path.length)[0];
}

export function httpServerPlugin(world: World): Plugin<{ port: number; host: string }> {
  return {
    name: 'http-server',
    parseConfig(raw) {
      const o = configObject(raw, 'http-server', ['port', 'host']);
      return { port: int(o, 'port', 'http-server', 4000, 0, 65535), host: str(o, 'host', 'http-server', '127.0.0.1') };
    },
    async apply(ctx, config) {
      const routes = new Registry<Route>('route');
      ctx.provide('routes', routes);
      const handle = async (req: IncomingMessage, res: ServerResponse) => {
        const url = new URL(req.url ?? '/', 'http://server.local');
        const route = pickRoute(routes.list(), req.method ?? 'GET', url.pathname);
        if (!route) { sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${url.pathname}` } }); return; }
        try { await route.handle(req, res, url); } catch (e) {
          if (!res.headersSent) sendFailure(res, e); else res.end();
          world.log(`${req.method} ${url.pathname} failed: ${(e as Error).message}`);
        }
      };
      const server = createServer((req, res) => { void handle(req, res); });
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(config.port, config.host, () => { server.off('error', reject); resolve(); });
      });
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : config.port;
      const host = config.host.includes(':') ? `[${config.host}]` : config.host;
      ctx.provide('listener', { url: `http://${host}:${port}` });
      ctx.effect(() => () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }));
    },
  };
}

interface SessionsConfig { secretFile: string; maxAgeHours: number; secureCookies: boolean }

/** Reads the signing secret, creating it (random, 32 bytes) on the first start. The file never holds anything else. */
async function loadSecret(file: string): Promise<Buffer> {
  try {
    const text = (await readFile(file, 'utf8')).trim();
    if (text.length < 32) throw new Error(`${file} holds fewer than 32 characters; delete it to make a new secret`);
    return Buffer.from(text, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    const secret = randomBytes(32).toString('base64url');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `${secret}\n`, { mode: 0o600, flag: 'wx' });
    return Buffer.from(secret, 'utf8');
  }
}

/** Signed tokens: base64url(JSON payload) "." base64url(HMAC-SHA256). */
export function createSessionService(secret: Buffer, maxAgeSeconds: number, now: () => number, secureCookies = false): SessionService {
  const sign = (body: string) => createHmac('sha256', secret).update(body).digest('base64url');
  return {
    cookie: (token) => sessionCookie(token, maxAgeSeconds, secureCookies),
    issue(identity) {
      const body = Buffer.from(JSON.stringify({ v: 1, ...identity, exp: Math.floor(now() / 1000) + maxAgeSeconds })).toString('base64url');
      return `${body}.${sign(body)}`;
    },
    verify(token) {
      if (!token) return null;
      const [body, sig, extra] = token.split('.');
      if (!body || !sig || extra !== undefined) return null;
      const expected = Buffer.from(sign(body));
      const given = Buffer.from(sig);
      if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
      let p: Record<string, unknown>;
      try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Record<string, unknown>; } catch { return null; }
      if (p['v'] !== 1 || typeof p['exp'] !== 'number' || p['exp'] * 1000 <= now()) return null;
      if (typeof p['email'] !== 'string' || typeof p['name'] !== 'string' || typeof p['login'] !== 'string' || typeof p['provider'] !== 'string') return null;
      if (p['role'] !== 'viewer' && p['role'] !== 'editor') return null;
      return { name: p['name'], login: p['login'], email: p['email'], role: p['role'], provider: p['provider'] } satisfies ServerIdentity;
    },
  };
}

export function sessionsPlugin(world: World): Plugin<SessionsConfig> {
  return {
    name: 'sessions',
    requires: ['routes'],
    parseConfig(raw) {
      const o = configObject(raw, 'sessions', ['secretFile', 'maxAgeHours', 'secureCookies']);
      return {
        secretFile: pathIn(world.baseDir, str(o, 'secretFile', 'sessions')),
        maxAgeHours: int(o, 'maxAgeHours', 'sessions', 24 * 7, 1, 24 * 365),
        secureCookies: bool(o, 'secureCookies', 'sessions', false),
      };
    },
    async apply(ctx, config) {
      const sessions = createSessionService(await loadSecret(config.secretFile), config.maxAgeHours * 3600, world.now, config.secureCookies);
      ctx.provide('sessions', sessions);
      const methods = new Registry<SignInMethod>('sign-in method');
      ctx.provide('signInMethods', methods);
      const routes = ctx.get('routes');
      ctx.effect(() => routes.register({
        id: 'auth:me', method: 'GET', path: '/api/auth/me',
        handle(req, res, url) {
          const token = requestToken(req);
          const identity = sessions.verify(token);
          if (!identity) {
            if (url.searchParams.get('optional') === '1') { sendJson(res, 200, { identity: null }); return; }
            sendJson(res, 401, { error: { code: 'INVALID_CREDENTIALS', message: 'Not signed in, or the session expired. Sign in again.' } });
            return;
          }
          sendJson(res, 200, { identity, token });
        },
      }));
      ctx.effect(() => routes.register({
        id: 'auth:logout', method: 'POST', path: '/api/auth/logout',
        handle(_req, res) { sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() }); },
      }));
      ctx.effect(() => routes.register({
        id: 'auth:methods', method: 'GET', path: '/api/auth/methods',
        handle(_req, res) { sendJson(res, 200, { methods: methods.list().map((m) => ({ id: m.id, ...m.publicInfo })) }); },
      }));
    },
  };
}

/** The `contentChanged` signal: saves announce themselves here; observers (the site rebuild) listen. */
export function eventsPlugin(world: World): Plugin {
  return {
    name: 'events',
    apply(ctx) {
      ctx.provide('contentChanged', new Signal((e) => world.log(`A listener of contentChanged failed: ${(e as Error)?.message ?? String(e)}`)));
    },
  };
}

