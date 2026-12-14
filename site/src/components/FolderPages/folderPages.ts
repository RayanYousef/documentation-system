// Which sidebar items a folder page lists. Pure (no Docusaurus runtime), so it is unit-tested in Node.
import type { PropSidebarItem } from '@docusaurus/plugin-content-docs';

/** The items of the sidebar folder whose page is at `permalink`, or null when no folder has that page. */
export function folderItems(items: readonly PropSidebarItem[], permalink: string): PropSidebarItem[] | null {
  for (const item of items) {
    if (item.type !== 'category') continue;
    if (item.href === permalink) return item.items;
    const inner = folderItems(item.items, permalink);
    if (inner) return inner;
  }
  return null;
}

/** What the page at `permalink` lists: its folder's items; for the home page, every top-level item but itself. */
export function pagesToList(items: readonly PropSidebarItem[], permalink: string, isHome: boolean): PropSidebarItem[] {
  if (isHome) return items.filter((i) => !(i.type === 'link' && i.href === permalink));
  return folderItems(items, permalink) ?? [];
}
