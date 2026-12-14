// After a change on the docs server (save, new page, rename, delete), the site is rebuilt before anyone sees it.
// This keeps one "watch" per tab (sessionStorage, so it survives the navigation a delete or rename causes) and
// decides from GET /api/site/build what to tell the reader. Pure apart from storage, so it is unit-tested.

/** What GET /api/site/build answers (services/server/src/plugins/site.ts). */
export interface BuildStatus { state: 'idle' | 'waiting' | 'building'; lastBuiltAt: string | null; lastError: string | null }

export interface RebuildWatch {
  /** The page to open when the change is live (null: reload the current page). */
  url: string | null;
  /** lastBuiltAt when the watch started; undefined until the first answer. A different value means a newer build. */
  baseline?: string | null;
  /** A build was seen running or waiting since the watch started. */
  sawBuild?: boolean;
  startedAt: number;
}

export type RebuildPhase = 'building' | 'live' | 'failed' | 'slow';

/** Longer than this without a finished build: say so instead of "Rebuilding" forever. */
export const SLOW_AFTER_MS = 10 * 60 * 1000;

/** The watch after one answer from the server, and what to show. */
export function nextPhase(watch: RebuildWatch, status: BuildStatus, now: number): { watch: RebuildWatch; phase: RebuildPhase } {
  const w: RebuildWatch = { ...watch, baseline: watch.baseline === undefined ? status.lastBuiltAt : watch.baseline };
  if (status.state !== 'idle') w.sawBuild = true;
  // A newer build, and none waiting or running after it: the change is on the site.
  if (status.state === 'idle' && status.lastBuiltAt !== w.baseline) return { watch: w, phase: 'live' };
  if (status.state === 'idle' && w.sawBuild && status.lastError) return { watch: w, phase: 'failed' };
  if (now - w.startedAt > SLOW_AFTER_MS) return { watch: w, phase: 'slow' };
  return { watch: w, phase: 'building' };
}

const KEY = 'docs-platform.rebuild-watch';
export const WATCH_EVENT = 'docs-platform:rebuild-watch';

export function readWatch(): RebuildWatch | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as RebuildWatch | null; } catch { return null; }
}

export function writeWatch(watch: RebuildWatch | null): void {
  try { if (watch) sessionStorage.setItem(KEY, JSON.stringify(watch)); else sessionStorage.removeItem(KEY); } catch { /* storage blocked: the status is only shown on this page */ }
}

/** Start (or restart) watching for the rebuild that carries a change; the status box picks it up. */
export function startRebuildWatch(url: string | null, now = Date.now()): void {
  const old = readWatch();
  // Still waiting for an earlier change: keep its baseline, the next build carries both.
  writeWatch({ url, startedAt: now, ...(old && old.baseline !== undefined ? { baseline: old.baseline, sawBuild: old.sawBuild } : {}) });
  window.dispatchEvent(new Event(WATCH_EVENT));
}
