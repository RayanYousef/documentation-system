import { test, expect, openEditor, button, fileOnMain, commitMessages, changedInLastCommit, signInWithToken } from './support';

const menu = async (page: import('@playwright/test').Page, item: string) => {
  await button(page, 'Page actions').click();
  await page.getByRole('menuitem', { name: item }).click();
};

test('New page in this folder: path prefilled, one commit with the page', async ({ page, gh }) => {
  await openEditor(page, 'systems/inventory');
  await menu(page, 'New page in this folder...');
  const dialog = page.getByRole('dialog', { name: 'New page' });
  await expect(dialog.getByLabel('New page path')).toHaveValue('systems/');
  await dialog.getByLabel('New page path').fill('systems/status-effects.md');
  await dialog.getByLabel('New page title').fill('Status Effects');
  await dialog.getByLabel('New page description').fill('Explains buffs and debuffs and how long they last.');
  await dialog.getByLabel('New page type').fill('system');
  await dialog.getByLabel('New page resource').fill('https://github.com/RayanYousef/documentation-system/blob/main/examples/unity-project/Assets/Scripts/Combat/DamagePipeline.cs');
  await button(page, 'Create').click();
  await expect(page.getByRole('status').filter({ hasText: 'Created systems/status-effects.md' })).toBeVisible();
  expect(commitMessages(gh)[0]).toBe('Add systems/status-effects.md');
  expect(fileOnMain(gh, 'site/docs/systems/status-effects.md')).toContain('title: Status Effects');
  expect(changedInLastCommit(gh)).toEqual(['site/docs/systems/status-effects.md']);
});

test('Rename moves the page in one commit (delete + add)', async ({ page, gh }) => {
  const before = commitMessages(gh).length;
  await openEditor(page, 'decisions/2026-08-ecs-vs-monobehaviour');
  await menu(page, 'Rename...');
  const dialog = page.getByRole('dialog', { name: 'Rename page' });
  await dialog.getByLabel('New path').fill('decisions/ecs-or-monobehaviour.md');
  await dialog.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Renamed to decisions/ecs-or-monobehaviour.md' })).toBeVisible();
  expect(commitMessages(gh).length).toBe(before + 1);
  expect(fileOnMain(gh, 'site/docs/decisions/2026-08-ecs-vs-monobehaviour.md')).toBeNull();
  expect(fileOnMain(gh, 'site/docs/decisions/ecs-or-monobehaviour.md')).not.toBeNull();
  expect(changedInLastCommit(gh)).toEqual(['site/docs/decisions/2026-08-ecs-vs-monobehaviour.md', 'site/docs/decisions/ecs-or-monobehaviour.md']);
});

test('Delete asks in a dialog, commits and goes to the folder page', async ({ page, gh }) => {
  await openEditor(page, 'assets/forge-props');
  await menu(page, 'Delete...');
  await page.getByRole('dialog', { name: 'Delete page' }).getByRole('button', { name: 'Delete page' }).click();
  await expect(page).toHaveURL(/\/assets\/$/);
  await expect(page.getByRole('status').filter({ hasText: 'Deleted assets/forge-props.md' })).toBeVisible();
  expect(commitMessages(gh)[0]).toBe('Delete assets/forge-props.md');
  expect(fileOnMain(gh, 'site/docs/assets/forge-props.md')).toBeNull();
});

test('Publish version (writer, live mode) snapshots the docs and tags the commit', async ({ page, gh }) => {
  await openEditor(page, 'getting-started');
  await menu(page, 'Publish version...');
  const dialog = page.getByRole('dialog', { name: 'Publish a frozen version' });
  await dialog.getByLabel('Version').fill('1.1.0');
  await dialog.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByTestId('edit-status')).toContainText('Published 1.1.0 (tag docs-v1.1.0');
  expect(gh.tags()).toContain('docs-v1.1.0');
  expect(JSON.parse(fileOnMain(gh, 'site/versions.json')!)[0]).toBe('1.1.0');
  expect(fileOnMain(gh, 'site/versioned_docs/version-1.1.0/getting-started.md')).not.toBeNull();
});

test('New page from the reading view: signs in, opens the dialog, creates the page', async ({ page, gh }) => {
  await page.goto('assets/');
  await page.getByTestId('new-page-button').click();
  await signInWithToken(page);
  const dialog = page.getByRole('dialog', { name: 'New page' });
  await expect(dialog.getByLabel('New page path')).toHaveValue('assets/');
  await dialog.getByLabel('New page path').fill('assets/sky-whales');
  await dialog.getByLabel('New page title').fill('Sky Whales');
  await dialog.getByLabel('New page description').fill('The large creatures that drift between islands.');
  await button(page, 'Create').click();
  await expect(page.getByRole('status').filter({ hasText: 'Created assets/sky-whales.md' })).toBeVisible();
  await expect(page.locator('[data-platform-editing]')).toHaveCount(0);
  expect(fileOnMain(gh, 'site/docs/assets/sky-whales.md')).toContain('title: Sky Whales');
});

test('Cancel on a dialog opened from the reading view goes back to reading', async ({ page, gh: _gh }) => {
  await page.goto('assets/forge-props');
  await page.getByTestId('page-more-button').click();
  await page.getByRole('menuitem', { name: 'Delete...' }).click();
  await signInWithToken(page);
  const dialog = page.getByRole('dialog', { name: /Delete/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('[data-platform-editing]')).toHaveCount(0);
  await expect(page.getByTestId('inplace-edit-button')).toBeVisible();
});
