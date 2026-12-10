// The one place the site turns config choices into implementations: `auth.provider` picks the AuthProvider,
// `content.backend` picks the ContentBackend and the CommentStore. A new provider or backend is a new case here
// (and a new value in the PlatformConfig type); nothing that uses them changes.
import type { AuthProvider, CommentStore, ContentBackend, PlatformConfig, Session } from '@platform/contracts';
import { GithubTokenProvider, MockAuthProvider, ServerAuthProvider } from '@platform/auth';
import { GithubBrowserBackend, HttpContentBackend } from '@platform/content';
import { GithubCommentStore, HttpCommentStore } from '@platform/content/comments';

/** The end of an exhaustive switch: compile error when a case is missing, a clear error for a bad config value. */
const unknownChoice = (_exhaustive: never, key: string, value: unknown): never => { throw new Error(`Unknown ${key} ${JSON.stringify(value)} in platform.config.js`); };

/** fetch that sends the session token to the docs server (the server also accepts its cookie). */
export function withBearer(f: typeof fetch, token: string | null): typeof fetch {
  if (!token) return f;
  return (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return f(input, { ...init, headers, credentials: 'same-origin' });
  };
}

const defaultFetch = (f?: typeof fetch): typeof fetch => f ?? globalThis.fetch.bind(globalThis);

export function authProviderFor(config: PlatformConfig, f?: typeof fetch): AuthProvider {
  const auth = config.auth;
  switch (auth.provider) {
    case 'github-token': return new GithubTokenProvider({ owner: config.organizationName, repo: config.projectName, fetch: f });
    case 'server': return new ServerAuthProvider({ url: auth.url, fetch: f });
    case 'mock': return new MockAuthProvider();
    default: return unknownChoice(auth, 'auth.provider', (auth as { provider: unknown }).provider);
  }
}

export function contentBackendFor(config: PlatformConfig, session: Session | null, f?: typeof fetch): ContentBackend {
  const content = config.content;
  switch (content.backend) {
    case 'github-browser':
      return new GithubBrowserBackend({
        owner: config.organizationName, repo: config.projectName, branch: config.deployBranch, sitePath: config.sitePath,
        codeRepos: config.codeRepos, token: session?.token ?? null, fetch: f,
      });
    case 'http': return new HttpContentBackend(content.url, withBearer(defaultFetch(f), session?.token ?? null));
    default: return unknownChoice(content, 'content.backend', (content as { backend: unknown }).backend);
  }
}

export function commentStoreFor(config: PlatformConfig, session: Session, f?: typeof fetch): CommentStore {
  const content = config.content;
  switch (content.backend) {
    case 'github-browser':
      return new GithubCommentStore({ owner: config.organizationName, repo: config.projectName, branch: config.deployBranch, sitePath: config.sitePath, token: session.token, fetch: f });
    case 'http': return new HttpCommentStore(content.url, withBearer(defaultFetch(f), session.token));
    default: return unknownChoice(content, 'content.backend', (content as { backend: unknown }).backend);
  }
}
