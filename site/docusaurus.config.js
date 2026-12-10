// @ts-check
import { themes as prismThemes } from 'prism-react-renderer';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import versions from './versions.json' with { type: 'json' };
import { okfFrontMatter } from './plugins/okf-front-matter.mjs';

// The platform config: platform.config.js, or the file PLATFORM_CONFIG names (relative to the repository root),
// for example `PLATFORM_CONFIG=platform.server.config.js` for a site served by the docs server.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platformFile = path.resolve(repoRoot, process.env.PLATFORM_CONFIG ?? 'platform.config.js');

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

    plugins: [
      // In-place editing (Edit button on Latest doc pages; disk saves on `npm start`). See site/docs/platform/editor.md.
      ['./plugins/platform-inplace-edit/index.mjs', { enabled: platform.features.editor, comments: platform.features.comments === true, codeRepos: platform.codeRepos }],
      // Comments on Latest doc pages: publishes comments/ into the build as platform/comments/*.json. See site/docs/platform/comments.md.
      ['./plugins/platform-comments/index.mjs', { enabled: platform.features.comments === true }],
      ...(platform.features.search
      ? [[
          '@orama/plugin-docusaurus-v3',
          {
            searchbox: {
              themeConfig: {
                colors: {
                  light: { '--background-color-primary': '#F4EEDF', '--background-color-secondary': '#EFE7D2', '--background-color-accent': '#6357C9', '--button-background-color-primary': '#6357C9', '--text-color-primary': '#131B3F', '--text-color-secondary': '#55608A', '--border-color-accent': '#6357C9' },
                  dark: { '--background-color-primary': '#131B3F', '--background-color-secondary': '#0C1230', '--background-color-accent': '#8F8AE8', '--button-background-color-primary': '#8F8AE8', '--text-color-primary': '#F4EEDF', '--text-color-secondary': '#9FB1E0', '--border-color-accent': '#8F8AE8' },
                },
              },
            },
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
