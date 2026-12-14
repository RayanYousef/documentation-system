import { describe, it, expect } from 'vitest';
import type { PropSidebarItem } from '@docusaurus/plugin-content-docs';
import { folderItems, pagesToList } from './folderPages';

const link = (href: string): PropSidebarItem => ({ type: 'link', href, label: href }) as PropSidebarItem;
const folder = (href: string, items: PropSidebarItem[]): PropSidebarItem => ({ type: 'category', href, label: href, items, collapsed: true, collapsible: true }) as PropSidebarItem;

const sidebar: PropSidebarItem[] = [
  link('/'),
  link('/getting-started'),
  folder('/systems/', [link('/systems/inventory'), folder('/systems/networking/', [link('/systems/networking/sync-model')])]),
];

describe('folder pages', () => {
  it('lists the pages of the folder whose page is shown, also a nested folder', () => {
    expect(folderItems(sidebar, '/systems/')!.map((i) => (i as { href: string }).href)).toEqual(['/systems/inventory', '/systems/networking/']);
    expect(folderItems(sidebar, '/systems/networking/')!.map((i) => (i as { href: string }).href)).toEqual(['/systems/networking/sync-model']);
  });
  it('lists nothing on a page that is not a folder page', () => {
    expect(pagesToList(sidebar, '/systems/inventory', false)).toEqual([]);
  });
  it('the home page lists the top-level sections, without itself', () => {
    expect(pagesToList(sidebar, '/', true).map((i) => (i as { href: string }).href)).toEqual(['/getting-started', '/systems/']);
  });
});
