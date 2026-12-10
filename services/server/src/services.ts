// The service keys of the docs server. Each plugin finds the others through these keys and never imports
// another plugin. A new capability adds its key here, next to its contract.
import type { CommentStore, ContentBackend, Identity } from '@platform/contracts';
import type { Registry, Signal } from '@platform/kernel';
import type { Route } from './http.js';

/** A signed-in person as the server knows them. `email` is required: it is the author of every save. */
export interface ServerIdentity extends Identity { email: string; provider: string }

/** Issues and checks session tokens. One implementation per server (the `sessions` plugin). */
export interface SessionService {
  issue(identity: ServerIdentity): string;
  /** The identity in a token, or null when the token is missing, broken, forged or expired. */
  verify(token: string | null | undefined): ServerIdentity | null;
  /** The Set-Cookie value that carries a token to the browser (private reading uses the cookie). */
  cookie(token: string): string;
}

/** A way to sign in, offered to the browser by `GET /api/auth/methods`. */
export interface SignInMethod {
  readonly id: string;
  /** Data the sign-in form needs (for Google, the client ID). Never a secret. */
  readonly publicInfo: Record<string, string>;
}

/** A save, rename, delete or comment that reached the store. Observers only (for example a site rebuild). */
export interface ContentChange { readonly kind: 'page' | 'asset' | 'comment' | 'version'; readonly by: string }

declare module '@platform/kernel' {
  interface Services {
    routes: Registry<Route>;
    /** Where the HTTP server listens, once it does. */
    listener: { readonly url: string };
    sessions: SessionService;
    signInMethods: Registry<SignInMethod>;
    content: ContentBackend;
    comments: CommentStore;
    contentChanged: Signal<ContentChange>;
  }
}
