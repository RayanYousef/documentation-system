// @ts-check
import { themes as prismThemes } from 'prism-react-renderer';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import versions from './versions.json' with { type: 'json' };
import { okfFrontMatter } from './plugins/okf-front-matter.mjs';
import { okfSidebarItems } from './plugins/sidebar-items.mjs';
import { theme, themeStylesheet } from '@platform/theme';

// The platform config: platform.config.js, or the file PLATFORM_CONFIG names (relative to the repository root),
// for example `PLATFORM_CONFIG=platform.server.config.js` for a site served by the docs server.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platformFile = path.resolve(repoRoot, process.env.PLATFORM_CONFIG ?? 'platform.config.js');

// The design of the site comes from one place, packages/theme/src/theme.ts. This plugin puts it on every
// page as the --theme-* CSS variables; src/css/custom.css, the editor and the comments only use those.
function platformThemePlugin() {
  return {
    name: 'platform-theme',
    injectHtmlTags: () => ({
      headTags: [{ tagName: 'style', attributes: { 'data-platform-theme': '' }, innerHTML: themeStylesheet(theme, { selector: "[data-theme='dark']" }) }],
    }),
  };
}

// The search window (Orama) has variables of its own. Each one points at a theme variable, so the window
// follows the theme in light and dark mode, and no color or font is written here.
const SEARCH_COLORS = {
  '--background-color-primary': 'var(--theme-bg)',
  '--background-color-secondary': 'var(--theme-bg)',
  '--background-color-tertiary': 'color-mix(in srgb, var(--theme-text) 8%, var(--theme-bg))',
  '--background-color-fourth': 'color-mix(in srgb, var(--theme-text) 12%, var(--theme-bg))',
  '--background-color-accent': 'var(--theme-primary)',
  '--background-color-reverse': 'var(--theme-text)',
  '--backdrop-background-color-primary': 'color-mix(in srgb, var(--theme-footer) 60%, transparent)',
  '--text-color-primary': 'var(--theme-text)',
  '--text-color-secondary': 'var(--theme-text-muted)',
  '--text-color-tertiary': 'var(--theme-text-muted)',
  '--text-color-inactive': 'color-mix(in srgb, var(--theme-text-muted) 60%, transparent)',
  '--text-color-accent': 'var(--theme-link)',
  '--text-color-reverse': 'var(--theme-bg)',
  '--border-color-primary': 'color-mix(in srgb, var(--theme-text) 18%, transparent)',
  '--border-color-secondary': 'color-mix(in srgb, var(--theme-text) 18%, transparent)',
  '--border-color-tertiary': 'color-mix(in srgb, var(--theme-text) 10%, transparent)',
  '--border-color-accent': 'var(--theme-primary)',
  '--icon-color-primary': 'var(--theme-text)',
  '--icon-color-secondary': 'var(--theme-text-muted)',
  '--icon-color-tertiary': 'var(--theme-text-muted)',
  '--icon-color-inactive': 'color-mix(in srgb, var(--theme-text-muted) 60%, transparent)',
  '--icon-color-reverse': 'var(--theme-bg)',
  '--button-background-color-primary': 'var(--theme-primary)',
  '--button-text-color-primary': 'var(--theme-on-primary)',
  '--button-background-color-secondary': 'var(--theme-bg)',
  '--button-background-color-secondary-hover': 'color-mix(in srgb, var(--theme-text) 8%, var(--theme-bg))',
  '--button-text-color-secondary': 'var(--theme-text)',
  '--button-border-color-secondary': 'color-mix(in srgb, var(--theme-text) 18%, transparent)',
  '--shadow-color-primary': 'color-mix(in srgb, var(--theme-footer) 40%, transparent)',
};
const SEARCH_THEME = {
  colors: { light: SEARCH_COLORS, dark: SEARCH_COLORS },
  typography: { '--font-primary': 'var(--theme-font-base)' },
  radius: { '--radius-xs': 'var(--theme-radius)', '--radius-s': 'var(--theme-radius)', '--radius-m': 'var(--theme-radius)', '--radius-l': 'var(--theme-radius)' },
};

// Docusaurus loads this file without top-level await, so the config is built in an async function.
/** @returns {Promise<import('@docusaurus/types').Config>} */
export default async function createConfig() {
  /** @type {import('@platform/contracts').PlatformConfig} */
  const platform = (await import(pathToFileURL(platformFile).href)).default;

  const repoUrl = `https://github.com/${platform.organizationName}/${platform.projectName}`;

  /** @type {import('@docusaurus/types').Config} */
  return {
    title: platform.title,
    tagline: platform.tagline,
    favicon: 'img/favicon.png',
    url: platform.siteUrl,
    baseUrl: platform.baseUrl,
    organizationName: platform.organizationName,
    projectName: platform.projectName,
    onBrokenLinks: 'throw',
    markdown: {
      hooks: { onBrokenMarkdownLinks: 'warn' },
      // Titles for the folder lists that OKF Core generates (site/plugins/okf-front-matter.mjs).
      parseFrontMatter: async (params) => {
        const result = await params.defaultParseFrontMatter(params);
        return { ...result, frontMatter: okfFrontMatter({ ...params, frontMatter: result.frontMatter }) };
      },
    },
    i18n: { defaultLocale: 'en', locales: ['en'] },
    // buildSha: the commit this build was made from (CI sets PLATFORM_BUILD_SHA). In-place editing keeps
    // showing a just-saved page until a build from a newer commit is served.
    // platform: the config above, read by the site's composition root in the browser (usePlatformConfig).
    customFields: { buildSha: process.env.PLATFORM_BUILD_SHA ?? 'local', platform },

    // Shows the search window's "Powered by" as text, so it does not load a logo from another website.
    clientModules: platform.features.search ? ['./src/components/Search/searchFooter.ts'] : [],

    plugins: [
      platformThemePlugin,
      // In-place editing (Edit button on Latest doc pages; disk saves on `npm start`). See site/docs/platform/editor.md.
      ['./plugins/platform-inplace-edit/index.mjs', { enabled: platform.features.editor, comments: platform.features.comments === true, codeRepos: platform.codeRepos }],
      // Comments on Latest doc pages: publishes comments/ into the build as platform/comments/*.json. See site/docs/platform/comments.md.
      ['./plugins/platform-comments/index.mjs', { enabled: platform.features.comments === true }],
      ...(platform.features.search
      ? [[
          '@orama/plugin-docusaurus-v3',
          {
            searchbox: { themeConfig: SEARCH_THEME },
          },
        ]]
      : []),
    ],

    presets: [[
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          // A folder's overview.md is the folder's page; OKF Core's generated index.md lists stay out of the sidebar.
          sidebarItemsGenerator: okfSidebarItems,
          routeBasePath: '/',
          editUrl: `${repoUrl}/edit/${platform.deployBranch}/${platform.sitePath}/`,
          // Files that must not become pages, plus Docusaurus defaults.
          exclude: ['**/README.md', '**/_*.{js,jsx,ts,tsx,md,mdx}', '**/_*/**', '**/*.test.{js,jsx,ts,tsx}', '**/__tests__/**'],
          lastVersion: 'current',
          versions: { current: { label: 'Latest' }, ...Object.fromEntries(versions.map((v) => [v, { label: v }])) },
        },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
      }),
    ]],

    themeConfig: /** @type {import('@docusaurus/preset-classic').ThemeConfig} */ ({
      colorMode: { defaultMode: 'dark', disableSwitch: false, respectPrefersColorScheme: false },
      navbar: {
        title: platform.navbarTitle,
        logo: { alt: `${platform.navbarTitle} logo`, src: 'img/logo.png' },
        items: [
          { type: 'docsVersionDropdown', position: 'left', dropdownActiveClassDisabled: true },
          { type: 'docSidebar', sidebarId: 'docsSidebar', position: 'left', label: 'Documentation' },
          { to: '/how-to-use/', position: 'left', label: 'How to use' },
          { href: repoUrl, position: 'right', className: 'header-github-link', 'aria-label': 'GitHub repository' },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          { title: 'Docs', items: [{ label: 'Home', to: '/' }] },
          { title: 'More', items: [{ label: 'GitHub Repository', href: repoUrl }] },
        ],
        copyright: platform.footerCopyright,
      },
      prism: { theme: prismThemes.github, darkTheme: prismThemes.dracula, additionalLanguages: ['csharp', 'yaml', 'bash', 'json'] },
    }),
  };
}
