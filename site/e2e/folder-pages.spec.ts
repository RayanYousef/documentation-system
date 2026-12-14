import { test, expect, openEditor, button, save, fileOnMain, caretAfter, changedInLastCommit, editButton } from './support';

const OVERVIEW = 'site/docs/systems/overview.md';

test('a folder page is the folder overview with the list of its pages under it', async ({ page }) => {
  await page.goto('systems/');
  const article = page.locator('article').first();
  await expect(article.locator('h1').first()).toHaveText('Systems');
  await expect(article).toContainText('Runtime systems that make up');
  const list = page.getByTestId('folder-pages');
  await expect(list.getByRole('heading', { name: 'Pages in this folder' })).toBeVisible();
  await expect(list.getByRole('link', { name: /Inventory/ })).toBeVisible();
  await expect(list.getByRole('link', { name: /Networking/ })).toBeVisible();
  await expect(editButton(page)).toBeVisible();
  // The folder opens its page from the sidebar, and the overview is not listed a second time inside it.
  await expect(page.locator('.theme-doc-sidebar-menu').getByRole('link', { name: 'Overview', exact: true })).toHaveCount(0);
});

test('the home page is the root overview and lists the top-level sections', async ({ page }) => {
  await page.goto('');
  await expect(page.getByTestId('folder-pages').getByRole('heading', { name: 'Sections' })).toBeVisible();
  await expect(page.getByTestId('folder-pages').getByRole('link', { name: /Systems/ })).toBeVisible();
});

test('a folder page is edited in place like a page, but cannot be renamed or deleted', async ({ page, gh }) => {
  await page.goto('systems/');
  await page.getByTestId('page-more-button').click();
  await expect(page.getByRole('menuitem', { name: 'Rename or move...' })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: 'Delete...' })).toBeDisabled();
  await page.keyboard.press('Escape');

  await openEditor(page, 'systems/');
  await expect(page.getByLabel('Page title')).toHaveValue('Systems');
  await caretAfter(page, 'Runtime systems that make up');
  await page.keyboard.type(' Edited in place.');
  await button(page, 'Page actions').click();
  await expect(page.getByRole('menuitem', { name: 'Rename...' })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: 'Delete...' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await save(page);
  await expect(page.getByTestId('saved-banner')).toBeVisible();

  const after = fileOnMain(gh, OVERVIEW)!;
  expect(after).toContain('Edited in place.');
  expect(after).toContain('type: group');
  expect(changedInLastCommit(gh)).toEqual([OVERVIEW]);
});
