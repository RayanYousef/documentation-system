import { ContentError } from '@platform/contracts';
import { checkPage } from './pages/pages.js';

export interface PageChange { path: string; text: string | null }
export interface ChangeSet { writes: Record<string, string>; deletes: string[] }

/** FNV-1a 64-bit hex digest: a stable etag that works in browsers and Node without crypto. */
export function contentEtag(text: string): string {
  let h = 0xcbf29ce484222325n;
  for (const ch of new TextEncoder().encode(text)) { h ^= BigInt(ch); h = (h * 0x100000001b3n) & 0xffffffffffffffffn; }
  return h.toString(16).padStart(16, '0');
}

/** Check the changed pages and return what to write and delete. Pure; a page that fails the check stops the whole change. */
export function planPageChanges(changes: PageChange[]): ChangeSet {
  const writes: Record<string, string> = {};
  const deletes: string[] = [];
  for (const c of changes) {
    if (c.text === null) deletes.push(c.path); else writes[c.path] = c.text;
  }
  const problems = Object.entries(writes).flatMap(([path, text]) => checkPage(path, text));
  if (problems.length) throw new ContentError('VALIDATION', `Page has ${problems.length} problem(s)`, problems);
  return { writes, deletes };
}
