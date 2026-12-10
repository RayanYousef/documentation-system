// Sign-in ways. Each one is its own plugin, registered as a sign-in method and given its own route.
// Adding a way (for example a company SSO) is a new plugin here plus one row in the server config.
import type { Role } from '@platform/contracts';
import type { Plugin } from '@platform/kernel';
import { configObject, oneOf, pathIn, str, strList } from '../config.js';
import { HttpFailure, readJson, sendJson } from '../http.js';
import { verifyPassword } from '../passwords.js';
import type { ServerIdentity } from '../services.js';
import { normalEmail, readUsers } from '../users.js';
import type { World } from '../world.js';
import '../services.js';

const loginOf = (email: string): string => email.split('@')[0]!.toLowerCase();

/** Same answer for an unknown email and a wrong password, so the form does not reveal who has an account. */
const WRONG = 'The email or the password is wrong.';

export function passwordAuthPlugin(world: World): Plugin<{ usersFile: string }> {
  return {
    name: 'auth-password',
    requires: ['routes', 'sessions', 'signInMethods'],
    parseConfig(raw) {
      const o = configObject(raw, 'auth-password', ['usersFile']);
      return { usersFile: pathIn(world.baseDir, str(o, 'usersFile', 'auth-password')) };
    },
    async apply(ctx, config) {
      // A broken users file stops the start; a missing one is allowed (the first user is added later).
      await readUsers(config.usersFile).catch((e: Error) => { if (!/does not exist/.test(e.message)) throw e; world.log(e.message); });
      const sessions = ctx.get('sessions');
      ctx.effect(() => ctx.get('signInMethods').register({ id: 'password', publicInfo: {} }));
      ctx.effect(() => ctx.get('routes').register({
        id: 'auth:password', method: 'POST', path: '/api/auth/password',
        async handle(req, res) {
          const body = await readJson(req);
          const email = typeof body['email'] === 'string' ? normalEmail(body['email']) : '';
          const password = typeof body['password'] === 'string' ? body['password'] : '';
          if (!email || !password) throw new HttpFailure(400, 'INVALID_CREDENTIALS', 'Enter your email and your password.');
          const user = (await readUsers(config.usersFile)).find((u) => u.email === email);
          if (!user || !(await verifyPassword(password, user.passwordHash))) { sendJson(res, 401, { error: { code: 'INVALID_CREDENTIALS', message: WRONG } }); return; }
          const identity: ServerIdentity = { name: user.name, login: loginOf(user.email), email: user.email, role: user.role, provider: 'password' };
          const token = sessions.issue(identity);
          sendJson(res, 200, { token, identity }, { 'Set-Cookie': sessions.cookie(token) });
        },
      }));
    },
  };
}

interface GoogleConfig { clientId: string; allowedDomains: string[]; allowedEmails: string[]; role: Role }

/** The fields of Google's tokeninfo answer this plugin reads. */
interface TokenInfo { aud?: string; iss?: string; email?: string; email_verified?: string | boolean; exp?: string; name?: string; hd?: string }

export const GOOGLE_TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';

/**
 * Checks a Google ID token with Google's tokeninfo endpoint: issued by Google for this client ID, not expired,
 * a verified email, and (when configured) an allowed company domain or email.
 */
export async function checkGoogleToken(credential: string, config: GoogleConfig, world: Pick<World, 'fetch' | 'now'>): Promise<{ email: string; name: string }> {
  let res: Response;
  try { res = await world.fetch(`${GOOGLE_TOKENINFO}?id_token=${encodeURIComponent(credential)}`); } catch (e) {
    throw new HttpFailure(502, 'NETWORK', `Google could not be reached: ${(e as Error).message}`);
  }
  if (res.status === 400) throw new HttpFailure(401, 'INVALID_CREDENTIALS', 'Google did not accept this sign-in. Try again.');
  if (!res.ok) throw new HttpFailure(502, 'NETWORK', `Google answered HTTP ${res.status}`);
  const info = (await res.json()) as TokenInfo;
  if (info.aud !== config.clientId) throw new HttpFailure(401, 'INVALID_CREDENTIALS', 'This Google sign-in was made for another site.');
  if (info.iss !== 'accounts.google.com' && info.iss !== 'https://accounts.google.com') throw new HttpFailure(401, 'INVALID_CREDENTIALS', 'The sign-in was not issued by Google.');
  if (!info.exp || Number(info.exp) * 1000 <= world.now()) throw new HttpFailure(401, 'INVALID_CREDENTIALS', 'The Google sign-in expired. Try again.');
  if (!info.email || (info.email_verified !== true && info.email_verified !== 'true')) throw new HttpFailure(401, 'INVALID_CREDENTIALS', 'Your Google account has no verified email.');
  const email = normalEmail(info.email);
  const domain = email.split('@')[1] ?? '';
  const domainOk = config.allowedDomains.length === 0 || config.allowedDomains.some((d) => d.toLowerCase() === domain || d.toLowerCase() === (info.hd ?? '').toLowerCase());
  const emailOk = config.allowedEmails.map(normalEmail).includes(email);
  if (!domainOk && !emailOk) throw new HttpFailure(403, 'NOT_COLLABORATOR', `${email} may not sign in here. Ask the docs owner to allow your account.`);
  return { email, name: info.name?.trim() || loginOf(email) };
}

export function googleAuthPlugin(world: World): Plugin<GoogleConfig> {
  return {
    name: 'auth-google',
    requires: ['routes', 'sessions', 'signInMethods'],
    parseConfig(raw) {
      const o = configObject(raw, 'auth-google', ['clientId', 'allowedDomains', 'allowedEmails', 'role']);
      const clientId = str(o, 'clientId', 'auth-google');
      if (!clientId.endsWith('.apps.googleusercontent.com')) throw new Error('auth-google: "clientId" must end with .apps.googleusercontent.com (create it in the Google Cloud console)');
      const allowedDomains = strList(o, 'allowedDomains', 'auth-google');
      const allowedEmails = strList(o, 'allowedEmails', 'auth-google');
      if (!allowedDomains.length && !allowedEmails.length) throw new Error('auth-google: set "allowedDomains" or "allowedEmails", or every Google account could sign in');
      return { clientId, allowedDomains, allowedEmails, role: oneOf(o, 'role', 'auth-google', ['viewer', 'editor'] as const, 'editor') };
    },
    apply(ctx, config) {
      const sessions = ctx.get('sessions');
      ctx.effect(() => ctx.get('signInMethods').register({ id: 'google', publicInfo: { clientId: config.clientId } }));
      ctx.effect(() => ctx.get('routes').register({
        id: 'auth:google', method: 'POST', path: '/api/auth/google',
        async handle(req, res) {
          const body = await readJson(req, 16 * 1024);
          if (typeof body['credential'] !== 'string' || !body['credential']) throw new HttpFailure(400, 'INVALID_CREDENTIALS', 'The Google sign-in sent no credential.');
          const { email, name } = await checkGoogleToken(body['credential'], config, world);
          const identity: ServerIdentity = { name, login: loginOf(email), email, role: config.role, provider: 'google' };
          const token = sessions.issue(identity);
          sendJson(res, 200, { token, identity }, { 'Set-Cookie': sessions.cookie(token) });
        },
      }));
    },
  };
}
