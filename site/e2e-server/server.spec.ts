// The docs server end to end, in a real browser: sign in with an email and a password, edit a page, save it
// through the server (the file changes on disk, no commit, the server rebuilds the site), and the rebuilt page
// shows the change. A viewer can sign in but not save. site/docs is put back exactly as it was afterwards.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DOCS = path.join(REPO_ROOT, 'site', 'docs');
const PAGE_FILE = path.join(DOCS, 'systems', 'inventory.md');
const git = (...args: string[]) => execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim();

function snapshot(dir: string, out: Map<string, Buffer> = new Map()): Map<string, Buffer> {
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) snapshot(abs, out);
    else out.set(abs, readFileSync(abs));
  }
  return out;
}

function restore(dir: string, before: Map<string, Buffer>): void {
  const now = snapshot(dir);
  for (const abs of now.keys()) if (!before.has(abs)) rmSync(abs, { force: true });
  for (const [abs, bytes] of before) if (!now.has(abs) || !now.get(abs)!.equals(bytes)) writeFileSync(abs, bytes);
}

let before: Map<string, Buffer>;
let headBefore: string;
let statusBefore: string;
test.beforeAll(() => {
  before = snapshot(DOCS);
  headBefore = git('rev-parse', 'HEAD');
  statusBefore = git('status', '--porcelain', '--', 'site/docs');
});
test.afterAll(() => {
  restore(DOCS, before);
  expect(git('status', '--porcelain', '--', 'site/docs')).toBe(statusBefore);
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const editor = (page: Page) => page.locator('[data-platform-editing] [data-slate-editor]');

async function signIn(page: Page, email: string, password: string) {
  await page.getByTestId('inplace-edit-button').click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to edit' });
  await expect(dialog).toContainText('Sign in with your docs account');
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Sign in' }).click();
}

test('an editor signs in with email and password, saves, and the rebuilt site shows the change', async ({ page, request }) => {
  await page.goto('systems/inventory');
  await signIn(page, 'mira@example.com', 'wrong password');
  await expect(page.getByRole('dialog', { name: 'Sign in to edit' }).getByRole('alert')).toContainText('The email or the password is wrong.');
  await page.getByRole('dialog', { name: 'Sign in to edit' }).getByLabel('Password').fill('editor password');
  await page.getByRole('dialog', { name: 'Sign in to edit' }).getByRole('button', { name: 'Sign in' }).click();

  await expect(editor(page)).toBeVisible();
  await editor(page).locator('p').first().click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Saved through the docs server.');
  await button(page, 'Save').click();

  const banner = page.getByTestId('saved-banner');
  await expect(banner).toContainText('The site updates after the rebuild finishes');
  // The rebuild status box follows the server's build.
  const status = page.getByTestId('rebuild-status');
  await expect(status).toHaveAttribute('data-phase', 'building');
  await expect(status).toContainText('Rebuilding the site with your change');
  await expect.poll(() => readFileSync(PAGE_FILE, 'utf8')).toContain('Saved through the docs server.');
  expect(git('rev-parse', 'HEAD')).toBe(headBefore); // commit: none in this config

  // The server rebuilds the site; afterwards the built page (not the tab's saved copy) carries the change.
  await expect.poll(async () => (await (await request.get('api/site/build')).json()).lastBuiltAt, { timeout: 480_000, intervals: [5_000] }).not.toBeNull();
  await expect.poll(async () => (await (await request.get('api/site/build')).json()).state, { timeout: 60_000 }).toBe('idle');
  const html = await (await request.get('systems/inventory')).text();
  expect(html).toContain('Saved through the docs server.');
  await expect(status).toHaveAttribute('data-phase', 'live', { timeout: 30_000 });
  await expect(status).toContainText('Your change is live.');
  await status.getByRole('button', { name: 'Show it' }).click();
  await expect(page.getByTestId('rebuild-status')).toHaveCount(0);
  await expect(page.getByTestId('saved-banner')).toHaveCount(0);
  await expect(page.locator('article .markdown')).toContainText('Saved through the docs server.');
});

test('a viewer can sign in but a save is refused with the reason, and nothing changes on disk', async ({ page, context }) => {
  await context.clearCookies();
  await page.goto('systems/inventory');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const text = readFileSync(PAGE_FILE, 'utf8');
  await signIn(page, 'vera@example.com', 'viewer password');
  await expect(editor(page)).toBeVisible();
  await editor(page).locator('p').first().click();
  await page.keyboard.type('Viewer edit. ');
  await button(page, 'Save').click();
  await expect(page.getByTestId('edit-status')).toContainText('Ask the docs owner for editor access');
  expect(readFileSync(PAGE_FILE, 'utf8')).toBe(text);
});
