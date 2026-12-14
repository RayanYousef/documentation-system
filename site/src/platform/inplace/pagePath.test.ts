import { describe, it, expect } from 'vitest';
import { isGeneratedFolderList, pageUrl, toEditablePage } from './pagePath';

const doc = (source: string, version = 'current', title = 'T') => toEditablePage({ source, version, title });

describe('toEditablePage', () => {
  it('maps a Latest doc source to its bundle path', () => {
    expect(doc('@site/docs/systems/inventory.md', 'current', 'Inventory')).toEqual({ version: 'current', path: 'systems/inventory.md', title: 'Inventory', isOverview: false });
    expect(doc('@site/docs/getting-started.md')?.path).toBe('getting-started.md');
    expect(doc('@site/docs/guide.mdx')?.path).toBe('guide.mdx');
  });

  it('marks folder overviews', () => {
    expect(doc('@site/docs/systems/overview.md')).toMatchObject({ path: 'systems/overview.md', isOverview: true });
    expect(doc('@site/docs/overview.md')).toMatchObject({ path: 'overview.md', isOverview: true });
  });

  it('never offers the generated folder lists', () => {
    expect(doc('@site/docs/systems/index.md')).toBeNull();
    expect(doc('@site/docs/index.md')).toBeNull();
    expect(isGeneratedFolderList('@site/docs/systems/index.md')).toBe(true);
    expect(isGeneratedFolderList('@site/docs/systems/overview.md')).toBe(false);
    expect(isGeneratedFolderList('@site/versioned_docs/version-1.0.0/index.md')).toBe(false);
  });

  it('never offers frozen versions', () => {
    expect(doc('@site/versioned_docs/version-1.0.0/systems/inventory.md', '1.0.0')).toBeNull();
    expect(doc('@site/docs/systems/inventory.md', '1.0.0')).toBeNull();
  });

  it('refuses anything outside site/docs or not Markdown', () => {
    expect(doc('@site/src/pages/index.md')).toBeNull();
    expect(doc('@site/docs/data.json')).toBeNull();
    expect(doc('@site/docs/../package.md')).toBeNull();
    expect(doc('@site/docs/.hidden/x.md')).toBeNull();
  });
});

describe('pageUrl', () => {
  it('gives the default Docusaurus route of a bundle page under the base url', () => {
    expect(pageUrl('/documentation-system/', 'systems/inventory.md')).toBe('/documentation-system/systems/inventory');
    expect(pageUrl('/documentation-system/', 'systems/index.md')).toBe('/documentation-system/systems/');
    expect(pageUrl('/documentation-system/', 'index.md')).toBe('/documentation-system/');
    expect(pageUrl('/', 'a/b.mdx')).toBe('/a/b');
  });
  it('a folder overview is the folder page, at the folder address', () => {
    expect(pageUrl('/', 'systems/overview.md')).toBe('/systems/');
    expect(pageUrl('/', 'overview.md')).toBe('/');
  });
});
