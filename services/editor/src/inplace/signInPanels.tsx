// What the sign-in dialog asks for, per AuthProvider (keyed by AuthProvider.id). A new provider is a new
// entry here plus its wiring in the site composition root; the dialog itself does not change.
import type { ReactNode } from 'react';
import type { Credentials } from '@platform/contracts';
import type { InPlaceHost } from '../host.js';
import { GoogleSignInButton } from './GoogleSignInButton.js';

export interface SignInField {
  /** Key in the values passed to toCredentials. */
  key: string;
  /** Accessible name of the input. */
  label: string;
  placeholder: string;
  secret: boolean;
  autoComplete?: string;
  type?: 'text' | 'email';
  /** Keep leading and trailing spaces (a password). Every other value is trimmed. */
  keepSpaces?: boolean;
}

export interface SignInPanel {
  /** One or two sentences: what to enter and why. */
  intro(host: Pick<InPlaceHost, 'config' | 'mode'>): ReactNode;
  /** The inputs of the form, in order. Empty when the panel offers only `alternatives`. */
  fields: SignInField[];
  toCredentials(values: Readonly<Record<string, string>>): Credentials;
  /** Text of the remember-me warning (what is stored on this device). */
  rememberWarning: string;
  /** A link shown under a sign-in error: where to read how to get a working credential. */
  help?(host: Pick<InPlaceHost, 'config'>): { label: string; href: string };
  /** Other ways to sign in shown under the form (a Google button). `signIn` runs the same login as the form. */
  alternatives?(host: Pick<InPlaceHost, 'config'>, signIn: (credentials: Credentials) => void): ReactNode;
}

const serverUrl = (config: InPlaceHost['config']): string => (config.auth.provider === 'server' ? config.auth.url : '');

export const SIGN_IN_PANELS: Readonly<Record<string, SignInPanel>> = {
  'github-token': {
    intro: ({ config }) => (
      <>
        Paste a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">fine-grained personal access token</a>{' '}
        scoped to <strong>{config.organizationName}/{config.projectName}</strong> with <strong>Contents: Read and write</strong>.
        Only write collaborators can sign in. Saves commit to <code>{config.deployBranch}</code>.
      </>
    ),
    fields: [{ key: 'token', label: 'GitHub token', placeholder: 'github_pat_...', secret: true }],
    toCredentials: (v) => ({ kind: 'github-token', token: v['token'] ?? '' }),
    help: ({ config }) => ({ label: 'Create your token', href: `${config.baseUrl}platform/editor#create-your-token` }),
    rememberWarning: 'Anyone using this browser profile can read the saved token and commit as you. Do not keep it on a shared machine; use Sign out in the page actions menu when done.',
  },
  mock: {
    intro: ({ mode }) => (mode === 'local-disk'
      ? <>Local editing: saves are written to the files in your working tree (no commit).</>
      : <>Development sign-in: choose a display name.</>),
    fields: [{ key: 'name', label: 'Display name', placeholder: 'Your name', secret: false }],
    toCredentials: (v) => ({ kind: 'mock', name: v['name'] ?? '', role: 'editor' }),
    rememberWarning: 'The name is kept in this browser until you sign out.',
  },
  server: {
    intro: () => <>Sign in with your docs account. Your name is recorded on every change you save.</>,
    fields: [
      { key: 'email', label: 'Email', placeholder: 'you@company.com', secret: false, type: 'email', autoComplete: 'username' },
      { key: 'password', label: 'Password', placeholder: 'Password', secret: true, autoComplete: 'current-password', keepSpaces: true },
    ],
    toCredentials: (v) => ({ kind: 'password', email: v['email'] ?? '', password: v['password'] ?? '' }),
    alternatives: ({ config }, signIn) => <GoogleSignInButton serverUrl={serverUrl(config)} onCredential={(credential) => signIn({ kind: 'google', credential })} />,
    rememberWarning: 'You stay signed in on this browser until you sign out. Do not keep it on a shared machine.',
  },
};
