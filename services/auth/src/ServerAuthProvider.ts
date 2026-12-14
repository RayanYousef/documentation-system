import { AuthError, type AuthErrorCode, type AuthProvider, type Credentials, type Identity, type Session } from '@platform/contracts';

export interface ServerAuthProviderOptions {
  /** Origin of the docs server ('' when it also serves the site). */
  url: string;
  fetch?: typeof fetch;
}

const codeFor = (status: number, code: unknown): AuthErrorCode =>
  status === 403 || code === 'NOT_COLLABORATOR' ? 'NOT_COLLABORATOR' : status === 401 || status === 400 || code === 'INVALID_CREDENTIALS' ? 'INVALID_CREDENTIALS' : 'NETWORK';

/**
 * Sign-in through the docs server (services/server): an email and password, or a Google account. The server
 * keeps the users and the GitHub robot token; the browser only holds the signed session token it returns.
 */
export class ServerAuthProvider implements AuthProvider {
  readonly id = 'server';
  private readonly base: string;
  private readonly f: typeof fetch;
  constructor(opts: ServerAuthProviderOptions) {
    this.base = opts.url.replace(/\/$/, '');
    this.f = opts.fetch ?? globalThis.fetch.bind(globalThis);
  }

  private async call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    let res: Response;
    try { res = await this.f(`${this.base}${path}`, { ...init, credentials: 'same-origin' }); } catch (e) {
      throw new AuthError('NETWORK', `The docs server cannot be reached: ${(e as Error).message}`);
    }
    let data: Record<string, unknown> = {};
    try { data = (await res.json()) as Record<string, unknown>; } catch { /* a body that is not JSON: reported below with the status */ }
    const error = data['error'] as { code?: unknown; message?: unknown } | undefined;
    if (!res.ok || error) {
      throw new AuthError(codeFor(res.status, error?.code), typeof error?.message === 'string' ? error.message : `The docs server answered HTTP ${res.status}`);
    }
    return data;
  }

  async login(credentials: Credentials): Promise<Session> {
    let route: string;
    let body: unknown;
    if (credentials.kind === 'password') {
      if (!credentials.email.trim() || !credentials.password) throw new AuthError('INVALID_CREDENTIALS', 'Enter your email and your password.');
      route = '/api/auth/password'; body = { email: credentials.email, password: credentials.password };
    } else if (credentials.kind === 'google') {
      route = '/api/auth/google'; body = { credential: credentials.credential };
    } else {
      throw new AuthError('UNSUPPORTED_CREDENTIALS', 'The docs server signs in with an email and password or a Google account');
    }
    const data = await this.call(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (typeof data['token'] !== 'string') throw new AuthError('NETWORK', 'The docs server sent no session token');
    return { provider: this.id, token: data['token'], createdAt: new Date().toISOString() };
  }

  async verify(session: Session): Promise<Identity> {
    if (session.provider !== this.id) throw new AuthError('INVALID_CREDENTIALS', 'Not a docs server session');
    const data = await this.call('/api/auth/me', { headers: { Authorization: `Bearer ${session.token}` } });
    const id = data['identity'] as Partial<Identity> | undefined;
    if (!id || typeof id.name !== 'string' || typeof id.login !== 'string' || (id.role !== 'viewer' && id.role !== 'editor')) {
      throw new AuthError('NETWORK', 'The docs server sent an identity in an unknown shape');
    }
    return { name: id.name, login: id.login, email: typeof id.email === 'string' ? id.email : null, role: id.role };
  }

  /** Adopts an active server cookie session (e.g. from signing in to private docs) without asking for credentials again. */
  async resume(): Promise<{ session: Session; identity: Identity } | null> {
    try {
      const data = await this.call('/api/auth/me?optional=1', { method: 'GET' });
      const id = data['identity'] as Partial<Identity> | null | undefined;
      const token = data['token'];
      if (!id || typeof token !== 'string' || typeof id.name !== 'string' || typeof id.login !== 'string' || (id.role !== 'viewer' && id.role !== 'editor')) return null;
      return {
        session: { provider: this.id, token, createdAt: new Date().toISOString() },
        identity: { name: id.name, login: id.login, email: typeof id.email === 'string' ? id.email : null, role: id.role },
      };
    } catch {
      return null;
    }
  }

  /** Forgets the session cookie the server set for private reading. Never fails the sign-out. */
  async logout(): Promise<void> {
    await this.f(`${this.base}/api/auth/logout`, { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
  }
}
