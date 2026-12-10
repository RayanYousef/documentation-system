// The content backend the site itself uses (3D viewers fetching code-repo assets), built from the config and
// the session saved on this device. A new one is built per use: it holds no connection, and a sign-in or a
// sign-out is seen at once.
import type { ContentBackend, PlatformConfig, Session } from '@platform/contracts';
import { SESSION_STORAGE_KEY } from '@platform/editor/session';
import { contentBackendFor } from './backends';

/** The editor's saved session on this device, or null (none saved, storage blocked, or not a session). */
export function readStoredSession(storage: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): Session | null {
  const raw = storage?.getItem(SESSION_STORAGE_KEY) ?? null;
  if (!raw) return null;
  try { return JSON.parse(raw) as Session; } catch (e) {
    console.warn(`Ignoring the saved editor session: ${(e as Error).message}`);
    return null;
  }
}

export function createContentBackend(config: PlatformConfig): ContentBackend {
  return contentBackendFor(config, readStoredSession());
}

export function defaultRefFor(config: PlatformConfig, repo: string): string {
  return config.codeRepos.find((r) => `${r.owner}/${r.repo}` === repo)?.defaultRef ?? 'main';
}
