// "Sign in with Google", shown when the docs server offers Google sign-in (GET <server>/api/auth/methods
// lists it with its client ID). Uses Google Identity Services; the ID token it returns is checked by the server.
import { useEffect, useRef, useState } from 'react';

interface GoogleIdentity {
  accounts: { id: {
    initialize(opts: { client_id: string; callback(r: { credential: string }): void }): void;
    renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
  } };
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';

function loadGis(): Promise<GoogleIdentity> {
  const w = window as unknown as { google?: GoogleIdentity };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  return new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: GIS_SRC, async: true });
    script.onload = () => (w.google ? resolve(w.google) : reject(new Error('Google sign-in did not load')));
    script.onerror = () => reject(new Error('Google sign-in could not be loaded. Check the network, or use your email and password.'));
    document.head.appendChild(script);
  });
}

/** The client ID of the server's Google sign-in, or null when the server does not offer it. */
export async function googleClientId(serverUrl: string, f: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<string | null> {
  const res = await f(`${serverUrl.replace(/\/$/, '')}/api/auth/methods`, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`The docs server did not list its sign-in ways (HTTP ${res.status})`);
  const { methods } = (await res.json()) as { methods: { id: string; clientId?: string }[] };
  return methods.find((m) => m.id === 'google')?.clientId ?? null;
}

export function GoogleSignInButton({ serverUrl, onCredential }: { serverUrl: string; onCredential(credential: string): void }) {
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [offered, setOffered] = useState(false);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  useEffect(() => {
    let alive = true;
    void (async () => {
      const clientId = await googleClientId(serverUrl);
      if (!clientId || !alive) return;
      setOffered(true);
      const google = await loadGis();
      if (!alive || !box.current) return;
      google.accounts.id.initialize({ client_id: clientId, callback: (r) => callback.current(r.credential) });
      google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'signin_with' });
    })().catch((e: Error) => { if (alive) { setOffered(true); setError(e.message); } });
    return () => { alive = false; };
  }, [serverUrl]);
  if (!offered) return null;
  return (
    <div className="ped-google" data-testid="google-sign-in">
      <p className="ped-or">or</p>
      <div ref={box} />
      {error && <p className="ped-problems" role="alert">{error}</p>}
    </div>
  );
}
