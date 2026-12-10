// Where pages and comments are kept. Exactly one `content` and one `comments` row per server.
//   *-local:  a folder on this machine (the site folder of a git checkout); a save is a git commit or stays
//             in the working tree.
//   *-github: a GitHub repository, written with one "docs robot" token read from an environment variable.
//             The commit author is still the signed-in person (the API routes set it).
import type { CodeRepoRef } from '@platform/contracts';
import { GithubBrowserBackend } from '@platform/content';
import { GithubCommentStore } from '@platform/content/comments';
import { GitCommitter, LocalCommentStore, LocalFolderBackend, WorkingTreeCommitter } from '@platform/content/node';
import type { Plugin } from '@platform/kernel';
import { configObject, oneOf, pathIn, str, type Raw } from '../config.js';
import type { World } from '../world.js';
import '../services.js';

function codeReposOf(o: Raw, plugin: string): CodeRepoRef[] {
  const v = o['codeRepos'];
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`${plugin}: "codeRepos" must be a list`);
  return v.map((r, i) => {
    const e = configObject(r, `${plugin}: codeRepos[${i}]`, ['owner', 'repo', 'defaultRef', 'label', 'pathPrefix']);
    const where = `${plugin}: codeRepos[${i}]`;
    const ref: CodeRepoRef = { owner: str(e, 'owner', where), repo: str(e, 'repo', where), defaultRef: str(e, 'defaultRef', where, 'main'), label: str(e, 'label', where) };
    if (e['pathPrefix'] !== undefined) ref.pathPrefix = str(e, 'pathPrefix', where);
    return ref;
  });
}

const committerFor = (commit: 'git' | 'none') => (commit === 'git' ? new GitCommitter() : new WorkingTreeCommitter());

interface LocalConfig { siteDir: string; commit: 'git' | 'none'; codeRepos: CodeRepoRef[] }

export function localContentPlugin(world: World): Plugin<LocalConfig> {
  return {
    name: 'content-local',
    parseConfig(raw) {
      const o = configObject(raw, 'content-local', ['siteDir', 'commit', 'codeRepos']);
      return { siteDir: pathIn(world.baseDir, str(o, 'siteDir', 'content-local')), commit: oneOf(o, 'commit', 'content-local', ['git', 'none'] as const, 'git'), codeRepos: codeReposOf(o, 'content-local') };
    },
    apply(ctx, c) {
      ctx.provide('content', new LocalFolderBackend({ siteDir: c.siteDir, codeRepos: c.codeRepos, committer: committerFor(c.commit), fetch: world.fetch }));
    },
  };
}

export function localCommentsPlugin(world: World): Plugin<{ siteDir: string; commit: 'git' | 'none' }> {
  return {
    name: 'comments-local',
    parseConfig(raw) {
      const o = configObject(raw, 'comments-local', ['siteDir', 'commit']);
      return { siteDir: pathIn(world.baseDir, str(o, 'siteDir', 'comments-local')), commit: oneOf(o, 'commit', 'comments-local', ['git', 'none'] as const, 'git') };
    },
    apply(ctx, c) {
      ctx.provide('comments', new LocalCommentStore({ siteDir: c.siteDir, committer: committerFor(c.commit) }));
    },
  };
}

interface GithubConfig { owner: string; repo: string; branch: string; sitePath: string; tokenEnv: string; codeRepos: CodeRepoRef[] }

function githubConfig(raw: unknown, plugin: string, world: World, withRepos: boolean): GithubConfig & { token: string } {
  const o = configObject(raw, plugin, ['owner', 'repo', 'branch', 'sitePath', 'tokenEnv', ...(withRepos ? ['codeRepos'] : [])]);
  const tokenEnv = str(o, 'tokenEnv', plugin);
  const token = world.env[tokenEnv];
  if (!token) throw new Error(`${plugin}: the environment variable ${tokenEnv} (the docs robot's GitHub token) is not set`);
  return { owner: str(o, 'owner', plugin), repo: str(o, 'repo', plugin), branch: str(o, 'branch', plugin, 'main'), sitePath: str(o, 'sitePath', plugin, 'site'), tokenEnv, token, codeRepos: withRepos ? codeReposOf(o, plugin) : [] };
}

export function githubContentPlugin(world: World): Plugin<GithubConfig & { token: string }> {
  return {
    name: 'content-github',
    parseConfig: (raw) => githubConfig(raw, 'content-github', world, true),
    apply(ctx, c) {
      ctx.provide('content', new GithubBrowserBackend({ owner: c.owner, repo: c.repo, branch: c.branch, sitePath: c.sitePath, codeRepos: c.codeRepos, token: c.token, fetch: world.fetch }));
    },
  };
}

export function githubCommentsPlugin(world: World): Plugin<GithubConfig & { token: string }> {
  return {
    name: 'comments-github',
    parseConfig: (raw) => githubConfig(raw, 'comments-github', world, false),
    apply(ctx, c) {
      ctx.provide('comments', new GithubCommentStore({ owner: c.owner, repo: c.repo, branch: c.branch, sitePath: c.sitePath, token: c.token, fetch: world.fetch }));
    },
  };
}
