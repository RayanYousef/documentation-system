import type { PageProblem } from '@platform/contracts';
import { parseFrontmatter } from './frontmatter.js';

/** Folder pages: the page of the folder itself, not an entry in it. */
const FOLDER_PAGES: ReadonlySet<string> = new Set(['index.md', 'README.md']);

const basename = (p: string): string => p.slice(p.lastIndexOf('/') + 1);

/** A doc page: a Markdown file that is not a folder page and not inside a dot folder. */
export function isDocPage(path: string): boolean {
  return path.endsWith('.md') && !FOLDER_PAGES.has(basename(path)) && !path.split('/').some((s) => s.startsWith('.'));
}

export interface DocPage { path: string; title: string; description: string; type: string; tags: string[]; body: string }

const str = (v: unknown): string => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));

/** Every doc page with a readable header and a title, sorted by path (docs-relative POSIX paths). */
export function listDocPages(files: Record<string, string>): DocPage[] {
  const pages: DocPage[] = [];
  for (const path of Object.keys(files).sort()) {
    if (!isDocPage(path)) continue;
    const { data, body } = parseFrontmatter(files[path]!);
    if (!data || !str(data['title'])) continue;
    const tags = Array.isArray(data['tags']) ? (data['tags'] as unknown[]).map(str) : [];
    pages.push({ path, title: str(data['title']), description: str(data['description']), type: str(data['type']), tags, body });
  }
  return pages;
}

/** The check every saved page must pass: a header the site can read, with a title. */
export function checkPage(path: string, text: string): PageProblem[] {
  const { data } = parseFrontmatter(text);
  if (!data) return [{ file: path, rule: 'frontmatter', message: 'missing frontmatter' }];
  if (!str(data['title'])) return [{ file: path, rule: 'frontmatter', message: 'missing "title"' }];
  return [];
}
