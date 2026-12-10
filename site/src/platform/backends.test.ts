import { describe, it, expect } from 'vitest';
import type { PlatformConfig } from '@platform/contracts';
import { authProviderFor, commentStoreFor, contentBackendFor } from './backends';

const base = { organizationName: 'o', projectName: 'r', deployBranch: 'main', sitePath: 'site', codeRepos: [] } as unknown as PlatformConfig;
const session = { provider: 'server', token: 'tok', createdAt: '' };

describe('the config picks the implementations', () => {
  it('GitHub: token sign-in, GitHub backend and comment store', () => {
    const config = { ...base, auth: { provider: 'github-token' }, content: { backend: 'github-browser' } } as PlatformConfig;
    expect(authProviderFor(config).id).toBe('github-token');
    expect(contentBackendFor(config, null).id).toBe('github-browser');
    expect(commentStoreFor(config, session).id).toBe('github-comments');
  });

  it('docs server: server sign-in; content and comments over HTTP with the session token', async () => {
    const config = { ...base, auth: { provider: 'server', url: '' }, content: { backend: 'http', url: '/api/content' } } as PlatformConfig;
    expect(authProviderFor(config).id).toBe('server');
    const calls: { url: string; auth: string | null }[] = [];
    const f: typeof fetch = async (input, init) => { calls.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization') }); return Response.json({ result: [] }); };
    await contentBackendFor(config, session, f).listVersions();
    expect(calls).toEqual([{ url: '/api/content/rpc', auth: 'Bearer tok' }]);
    expect(commentStoreFor(config, session, f).id).toBe('http-comments');
  });

  it('an unknown choice is an error that names the config key', () => {
    const config = { ...base, auth: { provider: 'ldap' }, content: { backend: 'ftp' } } as unknown as PlatformConfig;
    expect(() => authProviderFor(config)).toThrow('auth.provider "ldap"');
    expect(() => contentBackendFor(config, null)).toThrow('content.backend "ftp"');
  });
});
