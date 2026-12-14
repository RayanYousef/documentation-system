export type Role = 'viewer' | 'editor';

export interface Identity {
  name: string;
  login: string;
  email: string | null;
  role: Role;
}

export interface Session {
  provider: string;
  token: string;
  createdAt: string; // ISO 8601
}

export interface GithubTokenCredentials { kind: 'github-token'; token: string }
export interface MockCredentials { kind: 'mock'; name: string; role: Role }
/** Email and password, checked by the docs server against its users file. */
export interface PasswordCredentials { kind: 'password'; email: string; password: string }
/** A Google ID token (the `credential` that Google Identity Services hands the page), checked by the docs server. */
export interface GoogleCredentials { kind: 'google'; credential: string }
export type Credentials = GithubTokenCredentials | MockCredentials | PasswordCredentials | GoogleCredentials;

export type AuthErrorCode = 'INVALID_CREDENTIALS' | 'NOT_COLLABORATOR' | 'UNSUPPORTED_CREDENTIALS' | 'CANNOT_WRITE' | 'NETWORK';

export class AuthError extends Error {
  override readonly name = 'AuthError';
  constructor(public readonly code: AuthErrorCode, message: string) {
    super(message);
  }
}

/** Every authentication mechanism implements this and passes describeAuthProviderContract. */
export interface AuthProvider {
  readonly id: string;
  login(credentials: Credentials): Promise<Session>;
  verify(session: Session): Promise<Identity>;
  /** Restores an already-active session (such as a server session cookie from signing in to read private docs). */
  resume?(): Promise<{ session: Session; identity: Identity } | null>;
}
