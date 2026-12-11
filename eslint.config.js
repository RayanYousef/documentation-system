import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';

const platformPackages = ['contracts', 'kernel', 'viewers', 'auth', 'content'];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**', '**/build/**', '**/node_modules/**', '**/.docusaurus/**',
      'site/static/platform/**', 'scripts/lint-fixtures/**', '.ignored/**', '.examples/**', '.claude/**', '.data/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Plain-JS Node entry points (root scripts, site prebuild, site plugins, e2e helper) use Node globals.
    files: ['scripts/**/*.mjs', 'site/scripts/**/*.mjs', 'site/e2e/live/*.mjs', 'site/e2e-server/*.mjs', 'site/plugins/**/*.mjs', 'site/docusaurus.config.js', 'platform.server.config.js'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly', URL: 'readonly' } },
  },
  {
    // The OKF Core generator, copied from the ray-okf-core skill: a CommonJS Node script.
    files: ['scripts/**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { process: 'readonly', console: 'readonly', require: 'readonly', module: 'writable', __dirname: 'readonly' } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs}'],
    plugins: { boundaries },
    settings: {
      'boundaries/elements': [
        { type: 'contracts', pattern: 'packages/contracts/**' },
        // The plugin kernel of the docs server: generic, knows no plugin.
        { type: 'kernel', pattern: 'packages/kernel/**' },
        // The design tokens (colors, fonts, sizes): plain data plus the function that writes them as CSS variables.
        { type: 'theme', pattern: 'packages/theme/**' },
        // The docs server: plugins plus its entry point (src/main.ts, the one place that names them).
        { type: 'server', pattern: 'services/server/**' },
        { type: 'viewers', pattern: 'packages/viewers/**' },
        { type: 'auth', pattern: 'services/auth/**' },
        { type: 'content', pattern: 'services/content/**' },
        { type: 'editor', pattern: 'services/editor/**' },
        // Comments on doc pages: UI, anchoring and pure actions; sees contracts only (the site supplies stores and sign-in).
        { type: 'comments', pattern: 'services/comments/**' },
        { type: 'site-composition', pattern: 'site/src/platform/**', mode: 'full' },
        // Build-time Node scripts (prebuild artifacts) may use content like the root scripts do.
        { type: 'site-scripts', pattern: 'site/scripts/**', mode: 'full' },
        // The Docusaurus config: runs in Node at build time and may use the local plugins' helpers.
        { type: 'site-config', pattern: 'site/docusaurus.config.js', mode: 'full' },
        // Local Docusaurus plugins: bundler config and the dev server's disk endpoint (Node only, never in the browser bundle).
        { type: 'site-plugins', pattern: 'site/plugins/**', mode: 'full' },
        { type: 'site', pattern: 'site/**' },
        // platform.config.js is the one root file the site (and its composition root) may read (spec 4.7).
        { type: 'platform-config', pattern: 'platform.config.js', mode: 'full' },
        { type: 'root', pattern: ['scripts/**', 'eslint.config.js', 'vitest.workspace.ts'], mode: 'full' },
      ],
      'boundaries/ignore': ['**/*.test.*', '**/e2e/**', '**/e2e-server/**'],
      'import/resolver': { typescript: { project: ['./tsconfig.base.json', './*/*/tsconfig.json'] } },
    },
    rules: {
      // Rule 1: relative imports may not cross element boundaries.
      'boundaries/element-types': ['error', {
        default: 'disallow',
        rules: [
          { from: ['contracts'], allow: ['contracts'] },
          { from: ['kernel'], allow: ['kernel'] },
          { from: ['theme'], allow: ['theme'] },
          { from: ['server'], allow: ['server', 'kernel', 'theme', 'contracts', 'content'] },
          { from: ['viewers'], allow: ['viewers'] },
          { from: ['auth'], allow: ['auth', 'contracts'] },
          { from: ['content'], allow: ['content', 'contracts'] },
          { from: ['editor'], allow: ['editor', 'contracts', 'viewers'] },
          { from: ['comments'], allow: ['comments', 'contracts'] },
          { from: ['site'], allow: ['site', 'site-composition', 'contracts', 'viewers', 'platform-config'] },
          // The site composition root (site/src/platform) is the one place that wires implementations, including the editor.
          { from: ['site-composition'], allow: ['site', 'site-composition', 'contracts', 'viewers', 'auth', 'content', 'editor', 'comments', 'platform-config'] },
          { from: ['site-scripts'], allow: ['site-scripts', 'contracts', 'content', 'platform-config'] },
          { from: ['site-plugins'], allow: ['site-plugins', 'contracts', 'content', 'platform-config'] },
          { from: ['site-config'], allow: ['site', 'site-plugins', 'theme', 'platform-config'] },
          { from: ['root'], allow: ['root', 'platform-config', 'contracts', 'content'] },
        ],
      }],
      // Rule 2: package-name imports (@platform/*) follow the same table.
      'boundaries/external': ['error', {
        default: 'allow',
        rules: [
          { from: ['contracts'], disallow: platformPackages.filter((p) => p !== 'contracts').map((p) => `@platform/${p}`) },
          { from: ['kernel'], disallow: platformPackages.filter((p) => p !== 'kernel').map((p) => `@platform/${p}`) },
          { from: ['server'], disallow: ['@platform/auth', '@platform/viewers', '@platform/editor', '@platform/comments', '@platform/site'] },
          { from: ['viewers'], disallow: platformPackages.filter((p) => p !== 'viewers').map((p) => `@platform/${p}`) },
          { from: ['auth'], disallow: ['@platform/content', '@platform/viewers', '@platform/editor', '@platform/site'] },
          { from: ['content'], disallow: ['@platform/auth', '@platform/viewers', '@platform/editor', '@platform/site'] },
          { from: ['editor'], disallow: ['@platform/auth', '@platform/content', '@platform/site', '@platform/editor', '@platform/comments'] },
          { from: ['comments'], disallow: ['@platform/auth', '@platform/content', '@platform/content/*', '@platform/editor', '@platform/editor/*', '@platform/viewers', '@platform/site', '@platform/comments'] },
          { from: ['site'], disallow: ['@platform/auth', '@platform/content', '@platform/editor', '@platform/comments'] },
          { from: ['site-plugins'], disallow: ['@platform/auth', '@platform/editor', '@platform/viewers'] },
        ],
      }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
