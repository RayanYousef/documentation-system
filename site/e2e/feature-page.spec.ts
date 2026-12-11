import { test, expect } from './support';

const FEATURE = 'systems/networking/overview';

test('a feature page shows its header card on top: name, version, status, owner and what it is', async ({ page }) => {
  await page.goto(FEATURE);
  const card = page.getByTestId('feature-header');
  await expect(card.getByRole('heading', { level: 1, name: 'Networking' })).toBeVisible();
  await expect(card.getByTestId('feature-version')).toHaveText('1.2.0');
  await expect(card).toContainText('stable');
  await expect(card).toContainText('Networking team');
  await expect(card).toContainText('How Skyforge keeps up to four crews in sync');
  // The card is the page title: no second title above the tabs.
  await expect(page.locator('article h1')).toHaveCount(2); // the card's name and "Latest change"
});

test('the page address remembers the open tab', async ({ page }) => {
  await page.goto(FEATURE);
  await page.getByRole('tab', { name: 'Testing' }).click();
  await expect(page).toHaveURL(/[?&]tab=testing/);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Testing' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'How to test' })).toBeVisible();
});

test('a link to a heading inside a closed tab opens that tab', async ({ page }) => {
  await page.goto(`${FEATURE}#versions`);
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Versions' })).toBeInViewport();
});

test('other pages have no header card', async ({ page }) => {
  await page.goto('systems/inventory');
  await expect(page.locator('article h1').first()).toBeVisible();
  await expect(page.getByTestId('feature-header')).toHaveCount(0);
});
