export interface CodeRepoRef {
  owner: string;
  repo: string;
  defaultRef: string;
  label: string;
  /** Sub-folder of the repo that holds the project (when several projects share one repo). */
  pathPrefix?: string;
}

export interface PlatformConfig {
  siteUrl: string;
  baseUrl: string;
  organizationName: string;
  projectName: string;
  deployBranch: string;
  sitePath: string;
  title: string;
  tagline: string;
  navbarTitle: string;
  footerCopyright: string;
  /**
   * editor: show the in-place Edit button on Latest doc pages. viewers: 3D viewer UI. search: Orama search.
   * comments: comments on the text of Latest doc pages (needs editor for signing in; off when absent).
   */
  features: { editor: boolean; viewers: boolean; search: boolean; comments?: boolean };
  /**
   * How editors sign in on the built site. 'github-token': a GitHub token pasted by hand (no server).
   * 'server': the docs server (services/server) checks an email and password or a Google account; `url` is its
   * origin ('' when the server also serves the site).
   */
  auth: { provider: 'github-token' | 'mock' } | { provider: 'server'; url: string };
  /**
   * Where the built site reads and saves pages. 'github-browser': the GitHub API from the browser with the
   * signed-in token. 'http': a content endpoint (the docs server's `/api/content`), `url` is its base.
   */
  content: { backend: 'github-browser' } | { backend: 'http'; url: string };
  codeRepos: CodeRepoRef[];
}

export const repoKey = (r: Pick<CodeRepoRef, 'owner' | 'repo'>): string => `${r.owner}/${r.repo}`;
