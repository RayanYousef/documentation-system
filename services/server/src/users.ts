// The users file of email-and-password sign-in: {"users": [{"email", "name", "role", "passwordHash"}]}.
// Read on every sign-in, so adding a user needs no restart. Every entry is checked; a bad entry is an error.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Role } from '@platform/contracts';
import { hashPassword } from './passwords.js';

export interface UserEntry { email: string; name: string; role: Role; passwordHash: string }

const KEYS = ['email', 'name', 'role', 'passwordHash'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalEmail = (email: string): string => email.trim().toLowerCase();

export function parseUsers(text: string, file: string): UserEntry[] {
  let data: unknown;
  try { data = JSON.parse(text); } catch (e) { throw new Error(`${file}: not JSON (${(e as Error).message})`); }
  const users = (data as { users?: unknown })?.users;
  if (!data || typeof data !== 'object' || Object.keys(data).some((k) => k !== 'users') || !Array.isArray(users)) {
    throw new Error(`${file}: expected {"users": [...]}`);
  }
  const seen = new Set<string>();
  return users.map((u, i) => {
    const where = `${file}: users[${i}]`;
    if (!u || typeof u !== 'object') throw new Error(`${where} is not an object`);
    const extra = Object.keys(u).filter((k) => !KEYS.includes(k));
    if (extra.length) throw new Error(`${where} has unknown key(s) ${extra.join(', ')}`);
    const e = u as Record<string, unknown>;
    if (typeof e['email'] !== 'string' || !EMAIL.test(e['email'])) throw new Error(`${where}: "email" is not an email address`);
    if (typeof e['name'] !== 'string' || !e['name'].trim()) throw new Error(`${where}: "name" is empty`);
    if (e['role'] !== 'viewer' && e['role'] !== 'editor') throw new Error(`${where}: "role" must be viewer or editor`);
    if (typeof e['passwordHash'] !== 'string' || !e['passwordHash'].startsWith('scrypt$')) throw new Error(`${where}: "passwordHash" is missing or not a scrypt hash`);
    const email = normalEmail(e['email']);
    if (seen.has(email)) throw new Error(`${where}: ${email} is listed twice`);
    seen.add(email);
    return { email, name: e['name'].trim(), role: e['role'], passwordHash: e['passwordHash'] };
  });
}

export async function readUsers(file: string): Promise<UserEntry[]> {
  let text: string;
  try { text = await readFile(file, 'utf8'); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new Error(`Users file ${file} does not exist. Add a user with: docs-server add-user`);
    throw e;
  }
  return parseUsers(text, file);
}

/** Adds a user, or replaces the entry with the same email (a new password or role). Creates the file. */
export async function upsertUser(file: string, user: { email: string; name: string; role: Role; password: string }): Promise<'added' | 'updated'> {
  let users: UserEntry[] = [];
  try { users = parseUsers(await readFile(file, 'utf8'), file); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  const email = normalEmail(user.email);
  if (!EMAIL.test(email)) throw new Error(`"${user.email}" is not an email address`);
  if (!user.name.trim()) throw new Error('A name is required');
  const entry: UserEntry = { email, name: user.name.trim(), role: user.role, passwordHash: await hashPassword(user.password) };
  const at = users.findIndex((u) => u.email === email);
  if (at >= 0) users[at] = entry; else users.push(entry);
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, `${JSON.stringify({ users }, null, 2)}\n`, { mode: 0o600 });
  await rename(tmp, file);
  return at >= 0 ? 'updated' : 'added';
}
