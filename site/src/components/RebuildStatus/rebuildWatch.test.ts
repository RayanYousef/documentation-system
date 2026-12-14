import { describe, it, expect } from 'vitest';
import { nextPhase, SLOW_AFTER_MS, type BuildStatus } from './rebuildWatch';

const st = (state: BuildStatus['state'], lastBuiltAt: string | null, lastError: string | null = null): BuildStatus => ({ state, lastBuiltAt, lastError });

describe('nextPhase', () => {
  it('building while the server waits or builds, live once a newer build is done', () => {
    let w = { url: '/a', startedAt: 0 } as Parameters<typeof nextPhase>[0];
    let r = nextPhase(w, st('waiting', 't1'), 1000);
    expect(r.phase).toBe('building');
    expect(r.watch.baseline).toBe('t1');
    w = r.watch;
    r = nextPhase(w, st('building', 't1'), 2000);
    expect(r.phase).toBe('building');
    r = nextPhase(r.watch, st('idle', 't2'), 3000);
    expect(r.phase).toBe('live');
  });
  it('a first build ever (no lastBuiltAt before) also counts', () => {
    const r = nextPhase({ url: null, startedAt: 0 }, st('building', null), 1);
    expect(nextPhase(r.watch, st('idle', 't1'), 2).phase).toBe('live');
  });
  it('not live while another build is still waiting after a finished one', () => {
    const r = nextPhase({ url: null, startedAt: 0 }, st('building', 't1'), 1);
    expect(nextPhase(r.watch, st('waiting', 't2'), 2).phase).toBe('building');
  });
  it('failed: a build ran and the server is idle with an error and no newer build', () => {
    const r = nextPhase({ url: null, startedAt: 0 }, st('building', 't1'), 1);
    expect(nextPhase(r.watch, st('idle', 't1', 'The site build failed (exit 1)'), 2).phase).toBe('failed');
  });
  it('an old error from before the change does not count until a build ran', () => {
    expect(nextPhase({ url: null, startedAt: 0 }, st('idle', 't1', 'old error'), 1).phase).toBe('building');
  });
  it('slow after ten minutes without a newer build', () => {
    expect(nextPhase({ url: null, startedAt: 0, baseline: 't1' }, st('building', 't1'), SLOW_AFTER_MS + 1).phase).toBe('slow');
  });
});
