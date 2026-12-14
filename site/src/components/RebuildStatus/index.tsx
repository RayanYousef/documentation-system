// The rebuild status box (docs server only): after a save, a new page, a rename or a delete, it says that the
// site is being rebuilt, then that the change is live (with a button to show it), or that the rebuild failed.
// It asks GET /api/site/build every few seconds while a change is waiting; the watch lives in sessionStorage
// (rebuildWatch.ts), so it carries on across pages in this tab.
import React, { useCallback, useEffect, useState } from 'react';
import { usePlatformConfig } from '@site/src/platform/usePlatformConfig';
import { nextPhase, readWatch, writeWatch, WATCH_EVENT, type BuildStatus, type RebuildPhase, type RebuildWatch } from './rebuildWatch';
import styles from './styles.module.css';

const POLL_MS = 3000;

export function RebuildStatus() {
  const config = usePlatformConfig();
  const server = config.auth.provider === 'server' ? config.auth.url.replace(/\/$/, '') : null;
  const [watch, setWatch] = useState<RebuildWatch | null>(null);
  const [phase, setPhase] = useState<RebuildPhase>('building');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () => { setWatch(readWatch()); setPhase('building'); };
    load();
    window.addEventListener(WATCH_EVENT, load);
    return () => window.removeEventListener(WATCH_EVENT, load);
  }, []);

  useEffect(() => {
    if (server === null || !watch || phase === 'live' || phase === 'failed') return undefined;
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch(`${server}/api/site/build`, { credentials: 'include', cache: 'no-store' });
        if (!res.ok || !alive) return;
        const status = await res.json() as BuildStatus;
        const current = readWatch() ?? watch;
        const r = nextPhase(current, status, Date.now());
        if (!alive) return;
        writeWatch(r.watch);
        setError(status.lastError);
        setPhase(r.phase);
      } catch { /* offline for a moment: ask again on the next tick */ }
    };
    void check();
    const timer = setInterval(() => void check(), POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [server, watch, phase]);

  const dismiss = useCallback(() => { writeWatch(null); setWatch(null); }, []);
  const show = useCallback(() => {
    const url = watch?.url;
    writeWatch(null);
    // A full load: the rebuilt site has new files, which the page open now does not know about.
    if (url) window.location.assign(url); else window.location.reload();
  }, [watch]);

  if (server === null || !watch) return null;
  return (
    <div className={`${styles.box} ${styles[phase]}`} role="status" aria-live="polite" data-testid="rebuild-status" data-phase={phase}>
      {phase === 'building' && <>
        <span className={styles.spinner} aria-hidden />
        <span><strong>Rebuilding the site with your change.</strong> This usually takes a minute or two; you can keep reading.</span>
      </>}
      {phase === 'slow' && <>
        <span className={styles.spinner} aria-hidden />
        <span><strong>The rebuild is taking longer than usual.</strong> Your change is saved. Check again in a few minutes.</span>
        <button type="button" className="button button--sm button--secondary" onClick={dismiss}>Hide</button>
      </>}
      {phase === 'live' && <>
        <span><strong>Your change is live.</strong></span>
        <button type="button" className="button button--sm button--primary" onClick={show}>Show it</button>
        <button type="button" className="button button--sm button--secondary" onClick={dismiss}>Close</button>
      </>}
      {phase === 'failed' && <>
        <span><strong>The site could not be rebuilt.</strong> Your change is saved but not shown yet. Tell the person who runs the docs.{error && <small className={styles.detail}>{error}</small>}</span>
        <button type="button" className="button button--sm button--secondary" onClick={dismiss}>Close</button>
      </>}
    </div>
  );
}
