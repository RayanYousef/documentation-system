// The sign-in page of private docs: shown instead of any page while the visitor has no session.
// Plain HTML with a little script; the forms post to the same sign-in routes the editor uses.

/** "<" written so that it cannot close the <script> element it sits in. */
const LT_IN_SCRIPT = String.fromCharCode(92) + 'u003c';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function loginPage({ title, methods }: { title: string; methods: { id: string; clientId?: string }[] }): string {
  const password = methods.some((m) => m.id === 'password');
  const google = methods.find((m) => m.id === 'google');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in - ${esc(title)}</title>
<style>
  :root { color-scheme: light dark; --bg: #f4eedf; --fg: #131b3f; --muted: #55608a; --accent: #6357c9; --card: #fffaf0; }
  @media (prefers-color-scheme: dark) { :root { --bg: #131b3f; --fg: #f4eedf; --muted: #9fb1e0; --accent: #8f8ae8; --card: #0c1230; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
  main { width: min(360px, calc(100vw - 32px)); background: var(--card); padding: 28px; border-radius: 12px; box-shadow: 0 4px 24px rgb(0 0 0 / 0.15); }
  h1 { font-size: 1.3rem; margin: 0 0 4px; } p { color: var(--muted); margin: 0 0 20px; }
  label { display: block; font-size: 0.9rem; margin: 12px 0 4px; }
  input { width: 100%; box-sizing: border-box; padding: 9px 10px; border: 1px solid var(--muted); border-radius: 6px; font: inherit; background: transparent; color: inherit; }
  button { margin-top: 18px; width: 100%; padding: 10px; border: 0; border-radius: 6px; background: var(--accent); color: #fff; font: inherit; cursor: pointer; }
  button:disabled { opacity: 0.6; } #error { color: #c0392b; min-height: 1.5em; margin: 12px 0 0; }
  .or { text-align: center; margin: 18px 0 10px; color: var(--muted); font-size: 0.9rem; } #google { display: flex; justify-content: center; }
</style></head>
<body><main>
<h1>${esc(title)}</h1>
<p>These docs are private. Sign in to read them.</p>
${password ? `<form id="password-form">
  <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>
  <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
  <button type="submit">Sign in</button>
</form>` : ''}
${google ? `${password ? '<div class="or">or</div>' : ''}<div id="google"></div>` : ''}
${!password && !google ? '<p>No sign-in way is set up on this server. Ask the docs owner.</p>' : ''}
<p id="error" role="alert"></p>
</main>
<script>
const errorBox = document.getElementById('error');
async function signIn(route, body) {
  errorBox.textContent = '';
  const res = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) { errorBox.textContent = (data.error && data.error.message) || ('Sign-in failed (HTTP ' + res.status + ').'); return; }
  location.reload();
}
const form = document.getElementById('password-form');
if (form) form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = form.querySelector('button'); button.disabled = true;
  try { await signIn('/api/auth/password', { email: form.email.value, password: form.password.value }); } finally { button.disabled = false; }
});
</script>
${google ? `<script>
window.onGoogleLibraryLoad = () => {
  google.accounts.id.initialize({ client_id: ${JSON.stringify(google.clientId ?? '').replace(/</g, LT_IN_SCRIPT)}, callback: (r) => signIn('/api/auth/google', { credential: r.credential }) });
  google.accounts.id.renderButton(document.getElementById('google'), { theme: 'outline', size: 'large', width: 300 });
};
</script>
<script src="https://accounts.google.com/gsi/client" async></script>` : ''}
</body></html>`;
}
