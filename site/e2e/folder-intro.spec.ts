import { test, expect, openEditor, button, save, fileOnMain, caretAfter, changedInLastCommit } from './support';

const INTRO = 'site/docs/systems/index.md';

test('a folder intro is edited in place and saved like a page', async ({ page, gh }) => {
  await openEditor(page, 'systems/');
  await expect(page.getByLabel('Page title')).toHaveValue('Systems');
  await expect(button(page, 'Page settings')).toHaveCount(0);
  await caretAfter(page, 'Runtime systems that make up');
  await page.keyboard.type(' Edited in place.');
  await save(page);
  await expect(page.getByTestId('saved-banner')).toBeVisible();

  const after = fileOnMain(gh, INTRO)!;
  expect(after).toContain('Edited in place.');
  expect(after).not.toContain('okf:index');
  expect(changedInLastCommit(gh)).toEqual([INTRO]);
});
