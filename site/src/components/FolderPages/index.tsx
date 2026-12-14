// The list of a folder's pages and sub-folders, shown under the folder's overview (the folder page; see
// site/plugins/okf-front-matter.mjs). The home page (the root overview) lists the top-level sections.
// Built from the sidebar, so it shows the same pages, in the same order, as the sidebar does.
import React from 'react';
import DocCardList from '@theme/DocCardList';
import { useDocsSidebar } from '@docusaurus/plugin-content-docs/client';
import { pagesToList } from './folderPages';

export function FolderPages({ permalink, isHome }: { permalink: string; isHome: boolean }) {
  const sidebar = useDocsSidebar();
  const items = sidebar ? pagesToList(sidebar.items, permalink, isHome) : [];
  if (!items.length) return null;
  return (
    <section className="margin-top--lg" data-testid="folder-pages" aria-labelledby="folder-pages-heading">
      <h2 id="folder-pages-heading">{isHome ? 'Sections' : 'Pages in this folder'}</h2>
      <DocCardList items={items} />
    </section>
  );
}
