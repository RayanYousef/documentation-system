import { describe, it, expect } from 'vitest';
import { checkPage, isDocPage, listDocPages } from '../src/index.js';

describe('isDocPage', () => {
  it('accepts Markdown pages and refuses folder pages, dot folders and other files', () => {
    expect(isDocPage('systems/inventory.md')).toBe(true);
    expect(isDocPage('index.md')).toBe(false);
    expect(isDocPage('systems/index.md')).toBe(false);
    expect(isDocPage('README.md')).toBe(false);
    expect(isDocPage('.drafts/x.md')).toBe(false);
    expect(isDocPage('versions/1.0.0.json')).toBe(false);
  });
});

describe('listDocPages', () => {
  it('lists a page that has only a title, with empty values for the rest', () => {
    const pages = listDocPages({ 'a.md': '---\ntitle: Only a title\n---\n\nBody.\n' });
    expect(pages).toEqual([{ path: 'a.md', title: 'Only a title', description: '', type: '', tags: [], body: '\nBody.\n' }]);
  });
  it('leaves out a page without a header or without a title', () => {
    expect(listDocPages({ 'a.md': 'No header.\n', 'b.md': '---\ndescription: x\n---\n' })).toEqual([]);
  });
});

describe('checkPage', () => {
  it('accepts a page with a title and nothing else', () => {
    expect(checkPage('a.md', '---\ntitle: A\n---\n')).toEqual([]);
  });
  it('names the page and the missing part', () => {
    expect(checkPage('a.md', 'Text.\n')).toEqual([{ file: 'a.md', rule: 'frontmatter', message: 'missing frontmatter' }]);
    expect(checkPage('a.md', '---\ntype: x\n---\n')).toEqual([{ file: 'a.md', rule: 'frontmatter', message: 'missing "title"' }]);
  });
});
