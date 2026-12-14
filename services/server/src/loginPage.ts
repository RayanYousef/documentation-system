// The sign-in page of private docs: shown instead of any page while the visitor has no session.
// Plain HTML with a little script; the forms post to the same sign-in routes the editor uses.
// Its colors and fonts are the project theme (@platform/theme), in the reader's system light or dark mode.
import { theme, themeStylesheet } from '@platform/theme';

/** "<" written so that it cannot close the <script> element it sits in. */
const LT_IN_SCRIPT = String.fromCharCode(92) + 'u003c';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function loginPage({ title, methods, basePath = '/' }: { title: string; methods: { id: string; clientId?: string }[]; basePath?: string }): string {
  const password = methods.some((m) => m.id === 'password');
  const google = methods.find((m) => m.id === 'google');
  const asset = (rel: string) => esc(`${basePath}${rel}`);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in - ${esc(title)}</title>
<link rel="icon" href="${asset('img/favicon.png')}">
<style>
${themeStylesheet(theme, 'system')}
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 20px;
    background:
      radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--theme-primary) 16%, transparent), transparent 45%),
      radial-gradient(circle at 85% 85%, color-mix(in srgb, var(--theme-link) 14%, transparent), transparent 45%),
      var(--theme-bg);
    color: var(--theme-text); font-family: var(--theme-font-base); font-size: var(--theme-size-base); line-height: 1.5;
  }
  main {
    position: relative; width: min(860px, calc(100vw - 32px)); overflow: hidden;
    display: grid; grid-template-columns: minmax(260px, 1fr) minmax(300px, 1fr);
    background: var(--theme-surface); border: 1px solid var(--theme-outline);
    border-radius: calc(var(--theme-radius) * 2.2);
    box-shadow: 0 20px 56px color-mix(in srgb, var(--theme-footer) 24%, transparent);
  }
  main::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px; background: var(--theme-gradient); z-index: 2; }
  main:not(:has(.visual)) { width: min(420px, calc(100vw - 32px)); grid-template-columns: 1fr; }
  .visual {
    position: relative; display: flex; flex-direction: column; justify-content: flex-end; min-height: 380px;
    background: var(--theme-footer); overflow: hidden;
  }
  .visual img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
  .visual-caption {
    position: relative; z-index: 1; padding: 20px 24px;
    background: linear-gradient(to top, color-mix(in srgb, var(--theme-footer) 92%, transparent), transparent);
    color: var(--theme-on-danger); font-size: 0.9rem;
  }
  .visual-caption strong { display: block; font-size: 1rem; margin-bottom: 2px; }
  .visual-caption span { opacity: 0.88; }
  .panel { padding: 36px 34px; display: flex; flex-direction: column; justify-content: center; }
  .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
  .brand-logo { width: 38px; height: 38px; object-fit: contain; display: block; }
  h1 { font-family: var(--theme-font-heading); font-weight: var(--theme-heading-weight); font-size: 1.45rem; letter-spacing: -0.02em; margin: 0; }
  .lead { color: var(--theme-text-muted); margin: 0 0 22px; font-size: 0.95rem; }
  label { display: block; font-size: 0.86rem; font-weight: 600; margin: 14px 0 6px; color: var(--theme-text); }
  input {
    width: 100%; padding: 10px 12px; border: 1px solid var(--theme-outline); border-radius: var(--theme-radius);
    font: inherit; background: var(--theme-bg); color: var(--theme-text); transition: border-color 140ms ease, box-shadow 140ms ease;
  }
  input:focus { outline: none; border-color: var(--theme-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-primary) 22%, transparent); }
  button {
    margin-top: 20px; width: 100%; padding: 11px 14px; border: 0; border-radius: var(--theme-radius);
    background: var(--theme-primary); color: var(--theme-on-primary); font: inherit; font-weight: 600;
    cursor: pointer; transition: opacity 140ms ease, transform 140ms ease;
  }
  button:hover:not(:disabled) { opacity: 0.92; transform: translateY(-1px); }
  button:disabled { opacity: 0.6; cursor: wait; }
  #error { color: var(--theme-danger); font-size: 0.9rem; font-weight: 500; min-height: 1.4em; margin: 12px 0 0; }
  .or { text-align: center; margin: 18px 0 10px; color: var(--theme-text-muted); font-size: 0.86rem; }
  #google { display: flex; justify-content: center; }
  @media (max-width: 720px) {
    main { grid-template-columns: 1fr; width: min(440px, calc(100vw - 24px)); }
    .visual { min-height: 220px; }
    .panel { padding: 28px 24px; }
  }
</style></head>
<body><main>
<aside class="visual" aria-label="PraxiLabs mascot Oxi">
  <img src="${asset('img/oxi-signin.webp')}" alt="Oxi welcoming you to the documentation hub" onerror="this.closest('.visual').remove()">
  <div class="visual-caption"><strong>Welcome back</strong><span>Oxi is ready when you are.</span></div>
</aside>
<section class="panel">
<div class="brand">
  <img class="brand-logo" src="${asset('img/logo.png')}" alt="" onerror="this.remove()">
  <h1>${esc(title)}</h1>
</div>
<p class="lead">These docs are private. Sign in to read them.</p>
${password ? `<form id="password-form">
  <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>
  <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
  <button type="submit">Sign in</button>
</form>` : ''}
${google ? `${password ? '<div class="or">or</div>' : ''}<div id="google"></div>` : ''}
${!password && !google ? '<p class="lead">No sign-in way is set up on this server. Ask the docs owner.</p>' : ''}
<p id="error" role="alert"></p>
</section>
</main>
<script>
const errorBox = document.getElementById('error');
async function signIn(route, body) {
  errorBox.textContent = '';
  const res = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) { errorBox.textContent = (data.error && data.error.message) || ('Sign-in failed (HTTP ' + res.status + ').'); return; }
  if (typeof data.token === 'string') {
    try { localStorage.setItem('docs-platform.session', JSON.stringify({ provider: 'server', token: data.token, createdAt: new Date().toISOString() })); } catch {}
  }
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
