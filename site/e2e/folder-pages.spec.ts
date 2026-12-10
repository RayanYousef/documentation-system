import { test, expect, openEditor, button, save, fileOnMain, caretAfter, changedInLastCommit, editButton } from './support';

const OVERVIEW = 'site/docs/systems/overview.md';

test('a folder page is the generated list of its pages and cannot be edited', async ({ page }) => {
  await page.goto('systems/');
  const article = page.locator('article');
  await expect(article.getByRole('link', { name: 'Overview' })).toBeVisible();
  await expect(article.getByRole('link', { name: 'Inventory' })).toBeVisible();
  await expect(article.getByRole('link', { name: 'Networking' })).toBeVisible();
  await expect(editButton(page)).toHaveCount(0);
});

test('a folder overview is edited in place like a page, but cannot be renamed or deleted', async ({ page, gh }) => {
  await openEditor(page, 'systems/overview');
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
