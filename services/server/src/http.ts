// Routing and small request helpers shared by the server plugins.
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Route {
  /** Unique id in the routes registry, for example "auth:password". */
  readonly id: string;
  readonly method: 'GET' | 'POST';
  /** Exact path, or a prefix when it ends with "/*" (for example "/api/content/*"). */
  readonly path: string;
  handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> | void;
}

export function routeMatches(route: Route, method: string, pathname: string): boolean {
  if (route.method !== method) return false;
  return route.path.endsWith('/*') ? pathname.startsWith(route.path.slice(0, -1)) : pathname === route.path;
}

export function sendJson(res: ServerResponse, status: number, body: unknown, headers: Record<string, string | string[]> = {}): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

export class HttpFailure extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) { super(message); }
}

export async function readJson(req: IncomingMessage, limit = 64 * 1024): Promise<Record<string, unknown>> {
  const type = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!type.startsWith('application/json')) throw new HttpFailure(415, 'VALIDATION', 'Expected an application/json body');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).byteLength;
    if (size > limit) throw new HttpFailure(413, 'TOO_LARGE', `Request body over ${limit} bytes`);
    chunks.push(c as Buffer);
  }
  let parsed: unknown;
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpFailure(400, 'VALIDATION', 'Request body is not JSON'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new HttpFailure(400, 'VALIDATION', 'Expected a JSON object');
  return parsed as Record<string, unknown>;
}

export const SESSION_COOKIE = 'docs_session';

export function readCookie(req: IncomingMessage, name: string): string | null {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** The session token of a request: the `Authorization: Bearer` header, else the session cookie. */
export function requestToken(req: IncomingMessage): string | null {
  const auth = String(req.headers.authorization ?? '');
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return readCookie(req, SESSION_COOKIE);
}

export function sessionCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;
}

export const clearSessionCookie = (): string => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

/** Reports a thrown error as JSON with its status; anything unexpected is a 500 with its message. */
export function sendFailure(res: ServerResponse, e: unknown): void {
  if (e instanceof HttpFailure) { sendJson(res, e.status, { error: { code: e.code, message: e.message } }); return; }
  sendJson(res, 500, { error: { code: 'INTERNAL', message: (e as Error)?.message ?? String(e) } });
}
