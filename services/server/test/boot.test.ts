// The real boot test: every case starts the server from a real config file through main(), with only the
// outside world faked (Google, the site build command). Assertions are what a person or the browser sees.
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describeAuthProviderContract, describeContentBackendContract, MINI_BUNDLE } from '@platform/contracts/testing';
import { ServerAuthProvider } from '@platform/auth';
import { HttpContentBackend } from '@platform/content';
import { HttpCommentStore } from '@platform/content/comments';
import { git, listTags } from '@platform/content/node';
import { main, upsertUser, type MainWorld, type Started } from '../src/index.js';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';

interface Fixture { dir: string; repo: string; siteDir: string; config: string; logs: string[]; started?: Started; builds: string[][] }
const fixtures: Fixture[] = [];
const stop = async (f: Fixture) => { await f.started?.app.dispose(); await rm(f.dir, { recursive: true, force: true }); };
afterEach(async () => { for (const f of fixtures.splice(0)) await stop(f); });

/** Google's tokeninfo, faked: a credential "google:<email>:<aud>" is a valid token for that email and audience. */
const fakeGoogle: typeof fetch = async (input) => {
  const url = new URL(String(input));
  const [kind, email, aud] = (url.searchParams.get('id_token') ?? '').split(':');
  if (kind !== 'google' || !email) return new Response(JSON.stringify({ error: 'invalid_token' }), { status: 400 });
  return Response.json({ aud, iss: 'https://accounts.google.com', email, email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 600), name: 'Mira Okonkwo' });
};

function world(f: Fixture, extra: Partial<MainWorld> = {}): MainWorld {
  return {
    env: {}, fetch: fakeGoogle, now: () => Date.now(), log: (l) => f.logs.push(l), readSecret: async () => 'unused-password',
    run: async (command) => { f.builds.push([...command]); const out = command[command.indexOf('--out-dir') + 1]!; await mkdir(out, { recursive: true }); await writeFile(path.join(out, 'index.html'), '<h1>rebuilt</h1>'); return { code: 0, output: 'ok' }; },
    ...extra,
  };
}

type RowList = { id: string; plugin: string; config?: unknown; disabled?: boolean }[];

/** The rows a local docs server uses, as in services/server/server.config.example.json. */
const localRows = (over: { site?: Record<string, unknown>; api?: Record<string, unknown>; extra?: RowList } = {}): RowList => [
  { id: 'http', plugin: 'http-server', config: { port: 0 } },
  { id: 'sessions', plugin: 'sessions', config: { secretFile: 'data/session-secret' } },
  { id: 'events', plugin: 'events' },
  { id: 'password', plugin: 'auth-password', config: { usersFile: 'data/users.json' } },
  { id: 'google', plugin: 'auth-google', config: { clientId: CLIENT_ID, allowedDomains: ['example.com'] } },
  { id: 'content', plugin: 'content-local', config: { siteDir: 'repo/site', commit: 'git' } },
  { id: 'comments', plugin: 'comments-local', config: { siteDir: 'repo/site', commit: 'git' } },
  { id: 'content-api', plugin: 'content-api', config: { readers: 'public', ...over.api } },
  { id: 'comments-api', plugin: 'comments-api' },
  { id: 'site', plugin: 'site', config: { dir: 'build', basePath: '/docs/', ...over.site } },
  { id: 'builder', plugin: 'site-builder', config: { siteDir: 'repo/site', outDir: 'build', delayMs: 10 } },
  ...(over.extra ?? []),
];

/** `suite`: the fixture lives for a whole contract suite, which stops it through its harness cleanup. */
async function fixture(rows: RowList, suite = false): Promise<Fixture> {
  const dir = await mkdtemp(path.join(tmpdir(), 'docs-server-'));
  const repo = path.join(dir, 'repo');
  const siteDir = path.join(repo, 'site');
  for (const [rel, text] of Object.entries(MINI_BUNDLE)) {
    const abs = path.join(siteDir, 'docs', ...rel.split('/'));
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, text);
  }
  await mkdir(path.join(siteDir, 'static', 'models'), { recursive: true });
  await writeFile(path.join(siteDir, 'versions.json'), '[]\n');
  await git(repo, 'init', '-q', '-b', 'main');
  await git(repo, '-c', 'user.name=seed', '-c', 'user.email=seed@example.com', 'add', '-A');
  await git(repo, '-c', 'user.name=seed', '-c', 'user.email=seed@example.com', 'commit', '-q', '-m', 'seed');
  await mkdir(path.join(dir, 'build'), { recursive: true });
  await writeFile(path.join(dir, 'build', 'index.html'), '<h1>docs home</h1>');
  await upsertUser(path.join(dir, 'data', 'users.json'), { email: 'Ray@Example.com', name: 'Ray Editor', role: 'editor', password: 'correct horse' });
  await upsertUser(path.join(dir, 'data', 'users.json'), { email: 'vera@example.com', name: 'Vera Viewer', role: 'viewer', password: 'viewer pass' });
  const config = path.join(dir, 'server.config.json');
  await writeFile(config, JSON.stringify({ rows }, null, 2));
  const f: Fixture = { dir, repo, siteDir, config, logs: [], builds: [] };
  if (!suite) fixtures.push(f);
  return f;
}

async function started(rows = localRows(), extra: Partial<MainWorld> = {}, suite = false): Promise<Fixture & { url: string }> {
  const f = await fixture(rows, suite);
  const result = await main(['start', '--config', f.config], world(f, extra));
  expect(result.code, f.logs.join('\n')).toBe(0);
  f.started = result.started!;
  return { ...f, url: f.started.url };
}

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function signIn(url: string, email: string, password: string): Promise<string> {
  const provider = new ServerAuthProvider({ url });
  return (await provider.login({ kind: 'password', email, password })).token;
}

const bearer = (token: string): typeof fetch => (input, init) => fetch(input, { ...init, headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` } });

describe('docs server: start-up', () => {
  it('starts from the config file and lists every row as active', async () => {
    const s = await started();
    expect(s.logs.join('\n')).toMatch(/Docs server listening on http:\/\/127\.0\.0\.1:\d+/);
    expect(s.logs.filter((l) => / active$/.test(l))).toHaveLength(11);
    const methods = await (await fetch(`${s.url}/api/auth/methods`)).json();
    expect(methods).toEqual({ methods: [{ id: 'password' }, { id: 'google', clientId: CLIENT_ID }] });
  });

  it.each([
    ['an unknown config key', localRows({ site: { privat: true } }), /unknown config key\(s\) "privat"/],
    ['an unknown plugin', [...localRows(), { id: 'x', plugin: 'auth-ldap' }], /auth-ldap/],
    ['no content store for the content API', localRows().filter((r) => r.id !== 'content'), /content-api.*waits for: content/],
    ['two content stores', [...localRows(), { id: 'content-2', plugin: 'content-local', config: { siteDir: 'repo/site' } }], /content/],
    ['a Google client ID that is not one', localRows().map((r) => (r.id === 'google' ? { ...r, config: { clientId: 'abc', allowedDomains: ['example.com'] } } : r)), /apps\.googleusercontent\.com/],
    ['Google open to every account', localRows().map((r) => (r.id === 'google' ? { ...r, config: { clientId: CLIENT_ID } } : r)), /allowedDomains/],
    ['a GitHub store without its token', localRows().map((r) => (r.id === 'content' ? { id: 'content', plugin: 'content-github', config: { owner: 'o', repo: 'r', tokenEnv: 'DOCS_ROBOT_TOKEN' } } : r)), /DOCS_ROBOT_TOKEN/],
  ])('refuses to start with %s, names it and exits 1', async (_name, rows, message) => {
    const f = await fixture(rows);
    const result = await main(['start', '--config', f.config], world(f));
    expect(result.code).toBe(1);
    expect(f.logs.join('\n')).toMatch(message);
  });

  it('exits 2 on a wrong command line', async () => {
    const f = await fixture(localRows());
    expect((await main(['start', '--conf', f.config], world(f))).code).toBe(2);
    expect(f.logs.join('\n')).toMatch(/Unknown option --conf/);
  });

  it('a patch file turns a row off without editing the config', async () => {
    const f = await fixture(localRows());
    const patch = path.join(f.dir, 'no-google.json');
    await writeFile(patch, JSON.stringify({ patch: [{ id: 'google', disabled: true }] }));
    const result = await main(['start', '--config', f.config, '--patch', patch], world(f));
    f.started = result.started;
    expect(result.code).toBe(0);
    expect(await (await fetch(`${result.started!.url}/api/auth/methods`)).json()).toEqual({ methods: [{ id: 'password' }] });
  });
});

describe('docs server: sign-in', () => {
  it('email and password: right password signs in, a wrong one says so without telling which part was wrong', async () => {
    const s = await started();
    const ok = await post(`${s.url}/api/auth/password`, { email: 'ray@example.com', password: 'correct horse' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toMatch(/docs_session=.*HttpOnly/);
    const bad = await post(`${s.url}/api/auth/password`, { email: 'ray@example.com', password: 'wrong' });
    const unknown = await post(`${s.url}/api/auth/password`, { email: 'nobody@example.com', password: 'wrong' });
    expect(bad.status).toBe(401);
    expect((await bad.json()).error.message).toBe((await unknown.json()).error.message);
  });

  it('Google: an allowed company account signs in; another domain or another site is refused', async () => {
    const s = await started();
    const p = new ServerAuthProvider({ url: s.url });
    const id = await p.verify(await p.login({ kind: 'google', credential: `google:mira@example.com:${CLIENT_ID}` }));
    expect(id).toEqual({ name: 'Mira Okonkwo', login: 'mira', email: 'mira@example.com', role: 'editor' });
    await expect(p.login({ kind: 'google', credential: `google:eve@other.org:${CLIENT_ID}` })).rejects.toMatchObject({ code: 'NOT_COLLABORATOR' });
    await expect(p.login({ kind: 'google', credential: 'google:mira@example.com:another-site.apps.googleusercontent.com' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('Google down: the sign-in fails with a network error, not a wrong-password one', async () => {
    const s = await started(localRows(), { fetch: async () => { throw new Error('getaddrinfo ENOTFOUND'); } });
    await expect(new ServerAuthProvider({ url: s.url }).login({ kind: 'google', credential: 'google:a@example.com:x' })).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('add-user writes a hashed password the server accepts; the file never holds the password', async () => {
    const s = await started();
    const users = path.join(s.dir, 'data', 'users.json');
    const result = await main(['add-user', '--users', users, '--email', 'new@example.com', '--name', 'New Person', '--role', 'editor'], world(s, { env: { DOCS_NEW_PASSWORD: 'a long password' } }));
    expect(result.code).toBe(0);
    expect(await readFile(users, 'utf8')).not.toContain('a long password');
    expect(await signIn(s.url, 'new@example.com', 'a long password')).toMatch(/\./);
  });
});

describe('docs server: saving', () => {
  it('an editor saves a page: one git commit with the editor as author, whatever author the browser sent', async () => {
    const s = await started();
    const backend = new HttpContentBackend(`${s.url}/api/content`, bearer(await signIn(s.url, 'ray@example.com', 'correct horse')));
    const page = await backend.readPage('current', 'systems/inventory.md');
    await backend.writePage('current', 'systems/inventory.md', page.text.replace('title: Inventory', 'title: Inventory v2'), { message: 'Rename inventory', author: { name: 'Someone Else', email: 'else@example.com' }, expectedEtag: page.etag });
    expect(await readFile(path.join(s.siteDir, 'docs', 'systems', 'inventory.md'), 'utf8')).toContain('title: Inventory v2');
    expect(await git(s.repo, 'log', '-1', '--format=%an <%ae> %s')).toBe('Ray Editor <ray@example.com> Rename inventory');
  });

  it('a reader without a session and a viewer are refused, with the reason', async () => {
    const s = await started();
    const anon = new HttpContentBackend(`${s.url}/api/content`);
    const page = await anon.readPage('current', 'systems/inventory.md');
    const opts = { message: 'x', author: { name: 'x', email: 'x@example.com' }, expectedEtag: page.etag };
    await expect(anon.writePage('current', 'systems/inventory.md', page.text, opts)).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'Sign in to change the docs.' });
    const viewer = new HttpContentBackend(`${s.url}/api/content`, bearer(await signIn(s.url, 'vera@example.com', 'viewer pass')));
    await expect(viewer.writePage('current', 'systems/inventory.md', page.text, opts)).rejects.toMatchObject({ code: 'FORBIDDEN', message: expect.stringContaining('editor access') });
  });

  it('a comment is saved with the editor as author', async () => {
    const s = await started();
    const store = new HttpCommentStore(`${s.url}/api/content`, bearer(await signIn(s.url, 'ray@example.com', 'correct horse')));
    const { file, etag } = await store.read('systems/inventory.md');
    const thread = { id: 'c1', body: 'Why?', author: { login: 'x', name: 'X' }, createdAt: '2026-12-11T10:00:00.000Z', status: 'open' as const, replies: [], anchor: { exact: 'slots', prefix: '', suffix: '', tab: null } };
    await store.write('systems/inventory.md', { ...file, threads: [thread] }, { message: 'Comment', author: { name: 'X', email: 'x@example.com' }, expectedEtag: etag });
    expect(await git(s.repo, 'log', '-1', '--format=%an')).toBe('Ray Editor');
  });

  it('a save rebuilds the site into the served folder; a failed build is reported and the old site stays', async () => {
    let fail = true;
    const s = await started(localRows(), {
      run: async (command) => {
        if (fail) return { code: 1, output: ['[INFO] Building', '[ERROR] Error: Docusaurus found broken links!', '    at build (x.js:1:1)', 'npm error Lifecycle script `build` failed', 'npm error code 1', 'npm error path site', 'npm error workspace site', 'npm error command failed'].join('\n') };
        const out = command[command.indexOf('--out-dir') + 1]!;
        await mkdir(out, { recursive: true }); await writeFile(path.join(out, 'index.html'), '<h1>rebuilt</h1>');
        return { code: 0, output: '' };
      },
    });
    const backend = new HttpContentBackend(`${s.url}/api/content`, bearer(await signIn(s.url, 'ray@example.com', 'correct horse')));
    const save = async (n: number) => {
      const page = await backend.readPage('current', 'systems/inventory.md');
      await backend.writePage('current', 'systems/inventory.md', `${page.text}\nEdit ${n}.\n`, { message: `Edit ${n}`, author: { name: 'x', email: 'x@example.com' }, expectedEtag: page.etag });
    };
    const status = async () => (await fetch(`${s.url}/api/site/build`)).json();
    await save(1);
    await expect.poll(status).toMatchObject({ state: 'idle', lastError: expect.stringContaining('broken links') });
    expect(await (await fetch(`${s.url}/docs/`)).text()).toBe('<h1>docs home</h1>');
    fail = false;
    await save(2);
    await expect.poll(status).toMatchObject({ state: 'idle', lastError: null, lastBuiltAt: expect.any(String) });
    expect(await (await fetch(`${s.url}/docs/`)).text()).toBe('<h1>rebuilt</h1>');
  });
});

describe('docs server: first start', () => {
  it('with no site build yet, the server builds one and then serves it', async () => {
    const f = await fixture(localRows());
    await rm(path.join(f.dir, 'build'), { recursive: true, force: true });
    const result = await main(['start', '--config', f.config], world(f));
    f.started = result.started;
    expect(result.code).toBe(0);
    await expect.poll(async () => (await fetch(`${result.started!.url}/docs/`)).text()).toBe('<h1>rebuilt</h1>');
    expect(f.builds[0]).toEqual(['npm', 'run', 'build', '--', '--out-dir', `${path.join(f.dir, 'build')}.next`]);
    expect(f.logs.join(' ')).toContain('No site build in');
  });
});

describe('docs server: reading', () => {
  it('public docs: the site is served under its base path; files outside the build are never served', async () => {
    const s = await started();
    expect((await fetch(`${s.url}/`, { redirect: 'manual' })).headers.get('location')).toBe('/docs/');
    expect(await (await fetch(`${s.url}/docs/`)).text()).toBe('<h1>docs home</h1>');
    expect((await fetch(`${s.url}/docs/..%2f..%2fdata%2fusers.json`)).status).toBe(404);
  });

  it('private docs: no session shows the sign-in page; after signing in the page is served', async () => {
    const s = await started(localRows({ site: { private: true, title: 'Team Docs' }, api: { readers: 'signed-in' } }));
    await mkdir(path.join(s.dir, 'build', 'img'), { recursive: true });
    await writeFile(path.join(s.dir, 'build', 'img', 'logo.png'), 'png-bytes');
    const locked = await fetch(`${s.url}/docs/`);
    expect(locked.status).toBe(401);
    const html = await locked.text();
    expect(html).toContain('These docs are private');
    expect(html).toContain(CLIENT_ID);
    expect(html).toContain('/docs/img/oxi-signin.webp');
    // Sign-in screen brand assets load without a session; other assets stay private.
    expect((await fetch(`${s.url}/docs/img/logo.png`)).status).toBe(200);
    expect((await fetch(`${s.url}/docs/img/oxi-signin.webp`)).status).toBe(404);
    const res = await post(`${s.url}/api/auth/password`, { email: 'vera@example.com', password: 'viewer pass' });
    const cookie = res.headers.get('set-cookie')!.split(';')[0]!;
    expect(await (await fetch(`${s.url}/docs/`, { headers: { cookie } })).text()).toBe('<h1>docs home</h1>');
    // ServerAuthProvider.resume() picks up the cookie session so Edit/Comments need no second sign-in.
    expect(await new ServerAuthProvider({ url: s.url }).resume()).toBeNull();
    const withCookie: typeof fetch = (input, init) => fetch(input, { ...init, headers: { ...(init?.headers as Record<string, string>), cookie } });
    const resumed = await new ServerAuthProvider({ url: s.url, fetch: withCookie }).resume();
    expect(resumed?.identity).toMatchObject({ email: 'vera@example.com', role: 'viewer' });
    expect(resumed?.session.token).toMatch(/\./);
    await expect(new HttpContentBackend(`${s.url}/api/content`).listPages('current')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

// Liskov: the docs server's sign-in passes the same AuthProvider suite as every other provider.
describeAuthProviderContract('ServerAuthProvider (docs server)', async () => {
  const s = await started(localRows(), {}, true);
  return {
    cleanup: () => stop(s),
    provider: new ServerAuthProvider({ url: s.url }),
    validCredentials: { kind: 'password', email: 'ray@example.com', password: 'correct horse' },
    invalidCredentials: { kind: 'password', email: 'ray@example.com', password: 'nope' },
    nonCollaboratorCredentials: { kind: 'google', credential: `google:eve@other.org:${CLIENT_ID}` },
  };
});

// The content API is a ContentBackend too: the shared suite runs through HTTP against a real server.
describeContentBackendContract('docs server content API (HttpContentBackend)', async () => {
  const s = await started(localRows().map((r) => (r.id === 'content' ? { ...r, config: { siteDir: 'repo/site', commit: 'git', codeRepos: [{ owner: 'acme', repo: 'game', defaultRef: 'main', label: 'Game' }] } } : r)), {
    fetch: async (input) => (String(input).includes('/commits/') ? Response.json({ sha: 'b'.repeat(40) }) : fakeGoogle(input)),
  }, true);
  const token = await signIn(s.url, 'ray@example.com', 'correct horse');
  return {
    backend: new HttpContentBackend(`${s.url}/api/content`, bearer(token)),
    readFile: (rel) => readFile(path.join(s.siteDir, ...rel.split('/')), 'utf8').catch(() => null),
    listTags: () => listTags(s.repo),
    cleanup: () => stop(s),
  };
});
