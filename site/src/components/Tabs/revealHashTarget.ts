// A link to a heading inside a tab that is not open (a search hit, a link from another page): open that
// tab, then scroll to the heading. Docusaurus renders every tab panel and hides the closed ones, so the
// heading is in the page; it is only hidden.

/**
 * Opens every closed tab around the element with this id inside `root`, outermost first, by clicking its tab
 * label (so the tab components update their own state and the address). Returns the element and whether a tab
 * was opened (then the caller scrolls to it), or null when the id is not inside `root`.
 */
export function revealHashTarget(root: HTMLElement, id: string): { target: HTMLElement; opened: boolean } | null {
  if (!id) return null;
  const target = root.ownerDocument.getElementById(id);
  if (!target || !root.contains(target)) return null;
  const panels: HTMLElement[] = [];
  for (let p = target.closest<HTMLElement>('[role="tabpanel"]'); p && root.contains(p); p = p.parentElement?.closest<HTMLElement>('[role="tabpanel"]') ?? null) panels.unshift(p);
  let opened = false;
  for (const panel of panels) {
    if (!panel.hidden) continue;
    const container = panel.closest<HTMLElement>('.tabs-container');
    const list = container?.querySelector<HTMLElement>(':scope > [role="tablist"]');
    const siblings = panel.parentElement ? Array.from(panel.parentElement.children).filter((c) => c.getAttribute('role') === 'tabpanel') : [];
    const tab = list?.querySelectorAll<HTMLElement>(':scope > [role="tab"]')[siblings.indexOf(panel)];
    if (tab) { tab.click(); opened = true; }
  }
  return { target, opened };
}
