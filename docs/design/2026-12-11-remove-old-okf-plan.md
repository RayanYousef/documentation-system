# Remove the Old OKF Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Boxes marked `[x]` are already done in the working tree of the branch.

**Goal:** Remove every part of the old OKF layer (`packages/okf-core`, generated index blocks, `manifest.json`, code maps, `log.md`, `AGENTS.md`, the OKF agent skill) so the project builds, tests and runs without it.

**Architecture:** The three small pieces that are not really OKF (the page-header reader, the link pinning used when a version is published, and the folder reader) move into `services/content`. A save then writes only the changed page after one small check (readable header with a title). Everything else that only served the generated files is deleted, in the code, the tests, the docs content and CI.

**Tech Stack:** npm workspaces, TypeScript 5.7, Vitest 3, ESLint 9 with `eslint-plugin-boundaries`, Docusaurus 3.10, Plate (editor), Playwright.

**Spec:** `docs/design/2026-12-11-rebuild-direction.md` (section "Choices made for the OKF removal").

## Global Constraints

- Work on the branch `chore/remove-old-okf`. Never push. Never merge. Ray decides both.
- Commits: Ray has not yet said that commits are allowed. Ask once before the first commit. After a yes, commit after each task with the message given in the task.
- A save writes only the changed page. The only check is: the page has a header (frontmatter) that can be read, and a `title`.
- `resource` and `sources` in page headers stay in the pages as plain optional data. No code checks them.
- Link pinning at publish time (`rewriteRefs`) must keep working exactly as before.
- Folder pages (`index.md`) keep their hand-written text. Only the block between `<!-- okf:index -->` and `<!-- /okf:index -->` is removed.
- Do not edit `docs/design/2026-09-06-*`, `docs/design/2026-10-09-*` or `docs/research/*`. They are history and may mention OKF.
- New file and folder names: lowercase letters, digits and hyphens only.
- Text written for users (dialogs, docs pages): plain, simple English and short sentences.
- Machine setup before any test run: `npm ci`, then `npm run build -w @platform/contracts -w @platform/viewers -w @platform/auth -w @platform/content`, and once `npx playwright install chromium` (run inside `site/`).
- Python scripts used for bulk edits go in a temporary folder outside the repository, never in the project.

## Review Focus

1. A page saved from Raw mode with the `title` line deleted: the save is refused with the message `missing "title"`, the editor stays open and the edits are kept. (Test: Task 2 Step 2, Task 1 contract test.)
2. Two people save two different pages at nearly the same time: both changes are on the branch afterwards, none is lost. (Test: Task 1, `GithubBrowserBackend.race.test.ts`.)
3. A folder page (`index.md`) edited in the editor: it saves like any page, and nothing complains about a missing generated block. (Test: Task 2 `InPlaceEditor.test.tsx` "folder intros"; Task 3 `folder-intro.spec.ts`.)
4. Publishing a version when the docs hold no `manifest.json`: the frozen copy is written, links are pinned to the commit, and the already frozen version 1.0.0 still builds. (Test: Task 1 `writePipeline.test.ts` and the contract suite; Task 6 site build.)
5. A page with no `description`, `type` or `tags`: it still appears in page lists and search, with empty values. (Test: Task 1 Step 9 adds it.)

---

## Current state (2026-12-11)

All six tasks are done and committed on `chore/remove-old-okf`. Results of the final check:

- Type-check and lint: no error.
- Unit tests: 64 files, 608 passed, 5 skipped.
- Site build: success, no broken link.
- Browser tests on the built site: 105 passed, 1 passed on its second try (`links.spec.ts`, not related to this change).
- Browser tests on the dev server: 3 passed. They cover the hand check of Task 6 Step 3 (an edit is written to disk and changes only the page).

Changes made beyond the written steps: the menu and footer links to the deleted Change Log page were removed from `site/docusaurus.config.js`; `.claude/**` was added to the ESLint ignore list (stale worktree copies there produced lint errors); the rename test no longer expects a folder index to be updated.

---

### Task 1: Content service and contracts without OKF

**Files:**
- Moved: `packages/okf-core/src/frontmatter.ts` → `services/content/src/pages/frontmatter.ts`
- Moved: `packages/okf-core/src/rewrite.ts` → `services/content/src/pages/pinRefs.ts`
- Moved: `packages/okf-core/src/node/fs.ts` → `services/content/src/local/docsFolder.ts` (`readBundle` renamed to `readDocs`; it no longer reads `manifest.json`)
- Moved: `packages/okf-core/test/frontmatter.test.ts` → `services/content/test/frontmatter.test.ts`; `packages/okf-core/test/rewrite.test.ts` → `services/content/test/pinRefs.test.ts`
- Created: `services/content/src/pages/pages.ts`
- Modified: `services/content/src/writePipeline.ts`, `publishPipeline.ts`, `search/index.ts`, `github/GithubBrowserBackend.ts`, `local/LocalFolderBackend.ts`, `index.ts`, `node.ts`, `comments/commentsFile.ts`, `services/content/package.json`, `services/content/tsconfig.json`
- Modified: `packages/contracts/src/content.ts`, `packages/contracts/src/testing/contentBackendContract.ts`, `packages/contracts/src/testing/fixtures/miniBundle.ts`
- Tests: `services/content/test/writePipeline.test.ts`, `GithubBrowserBackend.race.test.ts`, `committer.test.ts`

**Interfaces:**
- Produces, from `@platform/contracts`:
  - `interface WriteResult { commitSha: string; commitUrl: string | null; etag: string }` (the field `regenerated` is gone)
  - `interface PageProblem { file: string; rule: string; message: string }`; a `ContentError` with code `VALIDATION` carries `PageProblem[]` in `details`
- Produces, from `@platform/content`:
  - `parseFrontmatter(text: string): { data: Record<string, unknown> | null; body: string; head: string }`
  - `isDocPage(path: string): boolean` (a `.md` file that is not `index.md` or `README.md` and not in a dot folder)
  - `listDocPages(files: Record<string, string>): DocPage[]` with `DocPage { path; title; description; type; tags: string[]; body }`
  - `checkPage(path: string, text: string): PageProblem[]`
  - `planPageChanges(changes: PageChange[]): ChangeSet` with `ChangeSet { writes: Record<string, string>; deletes: string[] }`
  - `rewriteRefs(text, pins)` and `planPublish(...)` (signatures unchanged)
  - `buildSearchIndex(files)`, `searchRaw(raw, query)` (signatures unchanged)
- Produces, from `@platform/content/node`: `readDocs(dir: string): Promise<Record<string, string>>`, `writeFiles(dir, writes)`

- [x] **Step 1: Move the three reusable files and their two tests with `git mv`**
- [x] **Step 2: Add `PageProblem` and remove `regenerated` in `packages/contracts/src/content.ts`**
- [x] **Step 3: Create `services/content/src/pages/pages.ts`** (`isDocPage`, `listDocPages`, `checkPage`)
- [x] **Step 4: Rewrite `writePipeline.ts`** so `planPageChanges(changes)` returns only the page writes and deletes, and throws `VALIDATION` with `PageProblem[]`
- [x] **Step 5: Remove `generateBundle` from `publishPipeline.ts`; use `listDocPages` in `search/index.ts` and both backends; export the new modules from `index.ts` and `node.ts`; drop `@platform/okf-core` from `package.json` and `tsconfig.json`**
- [x] **Step 6: Update the contract suite and `miniBundle.ts`** (no `log.md`, `AGENTS.md`, `manifest.json`, code map or index blocks; `INVALID_PAGE_TEXT` is now a page without a `title`)
- [x] **Step 7: Update `writePipeline.test.ts`, `GithubBrowserBackend.race.test.ts`, `committer.test.ts`**
- [x] **Step 8: Build and test**

Run: `npm run build -w @platform/contracts -w @platform/content` then `npx vitest run --project content --project contracts`
Result on 2026-12-11: 14 files passed, 139 tests passed, 5 skipped.

- [x] **Step 9: Add the test for Review Focus 5**

Create `services/content/test/pages.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { checkPage, isDocPage, listDocPages } from '../src/index.js';

describe('isDocPage', () => {
  it('accepts Markdown pages and refuses folder pages, dot folders and other files', () => {
    expect(isDocPage('systems/inventory.md')).toBe(true);
    expect(isDocPage('index.md')).toBe(false);
    expect(isDocPage('systems/index.md')).toBe(false);
    expect(isDocPage('README.md')).toBe(false);
    expect(isDocPage('.drafts/x.md')).toBe(false);
    expect(isDocPage('versions/1.0.0.json')).toBe(false);
  });
});

describe('listDocPages', () => {
  it('lists a page that has only a title, with empty values for the rest', () => {
    const pages = listDocPages({ 'a.md': '---\ntitle: Only a title\n---\n\nBody.\n' });
    expect(pages).toEqual([{ path: 'a.md', title: 'Only a title', description: '', type: '', tags: [], body: '\nBody.\n' }]);
  });
  it('leaves out a page without a header or without a title', () => {
    expect(listDocPages({ 'a.md': 'No header.\n', 'b.md': '---\ndescription: x\n---\n' })).toEqual([]);
  });
});

describe('checkPage', () => {
  it('accepts a page with a title and nothing else', () => {
    expect(checkPage('a.md', '---\ntitle: A\n---\n')).toEqual([]);
  });
  it('names the page and the missing part', () => {
    expect(checkPage('a.md', 'Text.\n')).toEqual([{ file: 'a.md', rule: 'frontmatter', message: 'missing frontmatter' }]);
    expect(checkPage('a.md', '---\ntype: x\n---\n')).toEqual([{ file: 'a.md', rule: 'frontmatter', message: 'missing "title"' }]);
  });
});
```

Run: `npx vitest run --project content test/pages.test.ts`
Expected: PASS (the code exists already). If the `body` value differs only in leading blank lines, correct the expected value in the test to what `parseFrontmatter` returns; do not change the parser.

- [x] **Step 10: Commit** (only after Ray allows commits)

```bash
git add packages/contracts services/content
git commit -m "refactor(content): save only the changed page; move header reader and link pinning out of okf-core"
```

---

### Task 2: Editor without the generated block

**Files:**
- Deleted: `services/editor/src/richtext/plate/nodes/OkfGeneratedElement.tsx`, `richtext/plate/page/PageOkfGeneratedElement.tsx`, `mdx/folderIntro.ts`, `mdx/folderIntro.test.ts`, `inplace/folderIntroGuard.ts`, `inplace/folderIntroGuard.test.ts`
- Modified: `services/editor/src/richtext/plate/markdown/docsMarkdown.ts`, `componentRules.ts`, `supportedSyntax.ts`, `nodes/docsNodesKit.tsx`, `nodes/keys.ts`, `kits/page-look-kit.tsx`, `theme-inpage/inplace.pcss`, `components/ProblemList.tsx`, `inplace/editSessionReducer.ts`, `inplace/InPlaceEditor.tsx`, `inplace/PageDialogs.tsx`, `inplace/signInPanels.tsx`, `host.ts`, `frontmatter/yamlDoc.ts`, `services/editor/package.json`
- Modified tests: `inplace/InPlaceEditor.test.tsx`, `richtext/createRichTextServices.test.ts`, `richtext/plate/markdown/componentRules.test.ts`, `supportedSyntax.test.ts`, `richtext/plate/page/page-look.test.tsx`, `frontmatter/yamlDoc.test.ts`
- Modified test pages: `richtext/plate/markdown/__fixtures__/pages/index.md`, `platform__index.md`, `platform__extending__index.md` (generated blocks removed)
- To modify: `services/editor/src/components/NewPageDialog.tsx`, `services/editor/src/components/dialogs.test.tsx`

**Interfaces:**
- Consumes: `PageProblem`, `WriteResult` from `@platform/contracts` (Task 1).
- Produces: `SavedResult { text: string; commitSha: string; commitUrl: string | null }` from `@platform/editor/inplace` (the field `regenerated` is gone). The site (Task 3) reads only `text`, `commitSha`, `commitUrl`.

- [x] **Step 1: Remove the generated-block node, its Markdown rules, its styles, the folder-intro guard and the local page check; update the tests** (done; `npx tsc -p services/editor/tsconfig.json` is clean)

- [x] **Step 2: Replace the one failing test**

The editor no longer checks a page before saving; the content service does, and the editor shows what it returns. In `services/editor/src/inplace/InPlaceEditor.test.tsx` delete the whole test `it('shows validation problems instead of saving', ...)` (it expects `missing "description"`, a rule that no longer exists). Then change the next test so it uses the real new problem:

```ts
  it('shows the backend VALIDATION details and keeps the editor open', async () => {
    const { backend } = await signedIn({ 'systems/inventory.md': PAGE });
    backend.writePage.mockRejectedValueOnce(new ContentError('VALIDATION', 'Page has 1 problem(s)', [{ file: 'systems/inventory.md', rule: 'frontmatter', message: 'missing "title"' }]));
    await type(byLabel('Page title'), 'X');
    await click(button('Save'));
    expect(q('.ped-problems')!.textContent).toContain('missing "title"');
    expect(q('[data-testid="edit-status"]')!.textContent).toContain('Page has 1 problem(s)');
    expect(button('Save')).toBeDefined();
  });
```

Run: `npx vitest run --project editor src/inplace/InPlaceEditor.test.tsx`
Expected: PASS, no failed test.

- [x] **Step 3: A new page must not get an empty `resource` line**

`resource` is optional now. Today the New page dialog writes `resource: ""` when the field is empty. Add this test inside `describe('NewPageDialog', ...)` in `services/editor/src/components/dialogs.test.tsx` (it uses the helpers `mount`, `type`, `byLabel`, `button`, `click` and `tick` that the file already defines):

```tsx
  it('writes no resource line when the resource field is empty', async () => {
    const onCreate = vi.fn(async () => {});
    const host = await mount(<NewPageDialog typesInUse={['guide']} defaultResource="" onCreate={onCreate} onClose={() => {}} />);
    await type(byLabel(host, 'New page path'), 'guides/new.md');
    await type(byLabel(host, 'New page title'), 'New');
    await type(byLabel(host, 'New page description'), 'A new page.');
    await click(button(host, 'Create'));
    await tick();
    const text = (onCreate.mock.calls[0] as unknown as [string, string])[1];
    expect(text).toContain('title: New');
    expect(text).not.toContain('resource');
  });
```

Run it: expected FAIL (the text contains `resource: ""`).

Then in `services/editor/src/components/NewPageDialog.tsx` change the line that builds the text to:

```ts
      const text = applyFields(template.body(title), { title, description, type, tags: [], resource: resource.trim() || undefined });
```

`applyFields` skips a field whose value is `undefined`. Run the test again: expected PASS.

- [x] **Step 4: Run every editor test**

Run: `npx vitest run --project editor`
Expected: all files pass, 0 failed.

- [x] **Step 5: Commit** (only after Ray allows commits)

```bash
git add services/editor
git commit -m "refactor(editor): remove the generated index block and the local page check"
```

---

### Task 3: Site, its scripts, plugins and browser tests

**Files:**
- Modify: `site/scripts/build-platform-artifacts.mjs`, `site/scripts/build-platform-artifacts.test.ts`
- Modify: `site/src/platform/inplace/pagePath.ts`, `site/src/platform/inplace/pagePath.test.ts`
- Modify: `site/plugins/platform-comments/publish.mjs`, `site/plugins/platform-comments/publish.test.ts`
- Modify: `site/plugins/platform-inplace-edit/devContentMiddleware.test.ts`
- Modify: `site/docusaurus.config.js` (line 54-55), `site/package.json` (line 28)
- Modify: `site/e2e/save.spec.ts`, `saves-in-a-row.spec.ts`, `folder-intro.spec.ts`, `conflict.spec.ts`, `page-actions.spec.ts`, `support.ts`, `site/e2e-dev/dev-mode.spec.ts`
- Check: `site/src/theme/DocItem/Content/index.tsx`, `site/src/platform/inplace/mountInPlaceEditor.tsx` for any use of `regenerated`

**Interfaces:**
- Consumes: `readDocs` and `buildSearchIndex` from `@platform/content/node`; `SavedResult` from Task 2.

- [x] **Step 1: The build script stops copying manifests**

In `site/scripts/build-platform-artifacts.test.ts` rename the test to `'copies components and versions and builds a search index per version into static/platform'`, delete the two lines that write `manifest.json` files and the line that reads `manifest-current.json`, remove `okf_version: "0.2"\n` from the sample `index.md` text, and set the expected list to:

```ts
    expect(written.sort()).toEqual(['components.json', 'search-index-1.0.0.json', 'search-index-current.json', 'versions.json']);
```

Run: `npx vitest run --project site scripts/build-platform-artifacts.test.ts` — expected FAIL (module `@platform/okf-core/node` or the list differs).

Then in `site/scripts/build-platform-artifacts.mjs`:

```js
// Writes the files the site fetches at runtime into static/platform/: the components list, the version list
// and one search index per docs version.
// Runs as `prebuild`/`prestart`. Importable for tests; executes when run directly.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSearchIndex, readDocs } from '@platform/content/node';
```

and replace the loop body with:

```js
  for (const [id, dir] of bundles) {
    await put(`search-index-${id}.json`, JSON.stringify(await buildSearchIndex(await readDocs(dir))));
  }
```

Delete the `exists` helper (it has no other use). Run the test again: expected PASS.

- [x] **Step 2: No page is "generated" any more**

In `site/src/platform/inplace/pagePath.test.ts` delete the two expectations for `@site/docs/log.md` and `@site/docs/code-maps/...`. In `site/src/platform/inplace/pagePath.ts` delete the comment `/** Generated files: ... */`, the constant `GENERATED`, and the condition that returns `null` for a path matching it. Run: `npx vitest run --project site src/platform/inplace/pagePath.test.ts` — expected PASS.

- [x] **Step 3: Comments publishing and the docs plugin stop naming `AGENTS.md`**

`site/plugins/platform-comments/publish.mjs` line 10 becomes:

```js
const NOT_A_PAGE = (name) => name.startsWith('_') || name.startsWith('.') || name === 'README.md';
```

In `publish.test.ts` delete the lines that write `docs/AGENTS.md` and `docs/manifest.json` and any expectation about them. In `site/docusaurus.config.js` replace lines 54-55 with:

```js
        // Files that must not become pages, plus Docusaurus defaults.
        exclude: ['**/README.md', '**/_*.{js,jsx,ts,tsx,md,mdx}', '**/_*/**', '**/*.test.{js,jsx,ts,tsx}', '**/__tests__/**'],
```

In `site/package.json` delete the line `"@platform/okf-core": "*",`.

- [x] **Step 4: The dev server test expects only the page to be written**

In `site/plugins/platform-inplace-edit/devContentMiddleware.test.ts` (around lines 84-101) rename the test to `'writes the page and creates no commit'`, delete the expectations on `res2.regenerated`, `manifest.json` and `log.md`, and assert instead that the page file on disk contains the new text and that `git status --porcelain` contains the page path (use the same page path the test already edits).

Run: `npx vitest run --project site` — expected: all pass.

- [x] **Step 5: Browser tests**

Make these changes, then run them in Step 6.

- `site/e2e/support.ts`: delete the helper at about line 209 (`/** The docs bundle on main as bundle-relative text files (for okf-core checks). */` and its function) if no spec uses it after the edits below. Remove any seeding of `manifest.json`, `log.md`, `AGENTS.md`, `code-maps/` and of index blocks from the fake repository content, if the file seeds them by hand (if it reads `site/docs` from disk, nothing to do here: Task 5 cleans the docs).
- `site/e2e/save.spec.ts`: delete the import from `@platform/okf-core`; rename the first test to `'edit the body, save: one commit on main with the page; the page shows it until the deploy'`; delete the `log.md` expectation (line 25) and every use of `generateBundle`, `analyzeBundle`, `validateBundle`; add an expectation that the commit changed exactly one file, the page, using the fake GitHub's commit record (compare the tree of the commit with the tree of its parent, as `support.ts` already allows through `gh`).
- `site/e2e/saves-in-a-row.spec.ts`: delete the import from `@platform/okf-core` and the `log.md` expectations (lines 33 and 72); assert instead that the page on main contains the text of the second save, and that two commits were made.
- `site/e2e/folder-intro.spec.ts`: delete the import; rename the test to `'a folder intro is edited in place and saved like a page'`; delete the three lines about `page.getByTestId('okf-generated')`; keep the part that edits the intro text and saves; assert the saved `index.md` on main contains the new intro text and no `okf:index`.
- `site/e2e/conflict.spec.ts`: replace the three `manifest` lines (33-35) with expectations on the two page files on main: one contains `Inventory and stacks`, the other contains `changed meanwhile`.
- `site/e2e/page-actions.spec.ts`: rename the first test to `'New page in this folder: path prefilled, one commit with the page'`; delete the `manifest.json` and `log.md` expectations (lines 23-24) and any expectation about an index bullet; keep the expectation that the new page file exists on main.
- `site/e2e-dev/dev-mode.spec.ts`: delete the `log.md` expectation at line 94; assert the page file on disk contains the new text.

- [x] **Step 6: Run the browser tests** (after Tasks 4 and 5, because the site must build)

Run inside `site/`: `npx playwright test` then `npx playwright test -c playwright.dev.config.ts`
Expected: every spec passes. One retry per test is normal for the 3D viewer specs.

- [x] **Step 7: Commit** (only after Ray allows commits)

```bash
git add site
git commit -m "refactor(site): build, plugins and browser tests without the old OKF files"
```

---

### Task 4: Delete the package, its commands, lint rules and CI steps

**Files:**
- Delete: `packages/okf-core/` (whole folder), `scripts/okf.mjs`, `.agents/skills/docs-platform/` (whole folder; the skill only explains the old OKF layout)
- Modify: `package.json`, `eslint.config.js`, `vitest.workspace.ts`, `.gitattributes`, `platform.config.js`, `README.md`
- Rename and modify: `.github/workflows/okf-validate.yml` → `.github/workflows/validate.yml`; modify `.github/workflows/deploy-pages.yml`
- Modify: `package-lock.json` (by `npm install`)

- [x] **Step 1: Delete the folders and the script**

```bash
git rm -r -q packages/okf-core scripts/okf.mjs .agents/skills/docs-platform
git mv .github/workflows/okf-validate.yml .github/workflows/validate.yml
```

- [x] **Step 2: `package.json`**

Delete the scripts `okf:generate` and `okf:check`, delete `"@platform/okf-core": "*",` from `devDependencies`, and set:

```json
    "typecheck": "tsc -b packages/contracts packages/viewers services/auth services/content services/editor services/comments && tsc -p site/tsconfig.json",
```

- [x] **Step 3: `eslint.config.js`**

- `platformPackages` becomes `['contracts', 'viewers', 'auth', 'content']`.
- Delete the element `{ type: 'okf-core', pattern: 'packages/okf-core/**' }`.
- In `boundaries/element-types`, delete the rule `{ from: ['okf-core'], ... }` and remove `'okf-core'` from every `allow` list. `contracts` becomes `allow: ['contracts']`.
- In `boundaries/external`: the `contracts` rule becomes `disallow: platformPackages.filter((p) => p !== 'contracts').map((p) => \`@platform/${p}\`)`; delete the `okf-core` rule; remove `'@platform/okf-core'` from the `comments` rule.
- In the plain-JS `files` list, delete `'packages/*/bin/*.js'` and `'.agents/skills/docs-platform/scripts/*.mjs'`.

Then check the lint fixtures still prove the rules: `npx vitest run --project scripts`. If a fixture under `scripts/lint-fixtures/` imports `@platform/okf-core` as its "bad" or "good" example, change that import to `@platform/content` (bad for `auth`) or `@platform/contracts` (good), keeping the meaning of the fixture.

- [x] **Step 4: Small files**

- `vitest.workspace.ts`: delete the line `'.agents/skills/docs-platform/vitest.config.ts',`.
- `.gitattributes`: replace the first comment block with:

```
# Normalize every text file to LF in the repo AND in the working tree, regardless of
# core.autocrlf. A CRLF checkout on Windows broke vite-node on .mjs files.
```

- `platform.config.js`: line 3 `// scripts/okf.mjs and CI.` becomes `// and CI.`; in the `codeRepos` comment remove the sentences about the validator rule `undeclared-repo` and about the generator writing one code map per entry, and keep the sentence that `publishVersion` resolves one pin per entry.

- [x] **Step 5: CI workflows**

In both workflow files change the build line to:

```yaml
        run: npm run build -w @platform/contracts -w @platform/viewers -w @platform/auth -w @platform/content
```

and delete the step named `OKF validate (Latest + frozen versions, stale check)` in `validate.yml` and the step named `OKF validate` in `deploy-pages.yml`. Keep `name: Validate docs and platform`.

- [x] **Step 6: `README.md`**

- First line of the description: `Docusaurus site + in-place page editing + comments + 3D viewers, organised as a contracts-first monorepo.`
- "Use it for a new project", step 2: `Replace site/docs/ with your pages.` Step 3: remove `-w @platform/okf-core` from the build line, delete the line `npm run okf:generate`, and delete the paragraph that starts with `The packages export from the git-ignored dist/ folder` up to `undeclared-repo`; replace it with `The packages export from the git-ignored dist/ folder, so they must be built before the site.`
- Step 4: remove `; okf-validate.yml guards every push` and write `validate.yml runs lint and tests on every push`.
- Commands table: delete the `okf:generate / okf:check` row.
- Architecture: delete the sentence about `index.md`, `manifest.json` and the code map, and delete the links `OKF Core` and `Agent skill` from the Components list.
- Roadmap: delete `and the push-triggered documentation updater` only if Task 5 removes that roadmap item; otherwise keep.

- [x] **Step 7: Refresh the lock file and verify**

```bash
npm install --no-audit --no-fund
git diff --stat package-lock.json
npm run build -w @platform/contracts -w @platform/viewers -w @platform/auth -w @platform/content
npm run typecheck
npm run lint
```

Expected: the lock file loses the `packages/okf-core` and `node_modules/@platform/okf-core` entries (other changes should be only `"peer": true` flags; if versions of other packages change, run `git checkout -- package-lock.json` and use `npm install --package-lock-only` instead). Typecheck and lint end with no error.

- [x] **Step 8: Commit** (only after Ray allows commits)

```bash
git add -A package.json package-lock.json eslint.config.js vitest.workspace.ts .gitattributes platform.config.js README.md .github packages scripts .agents
git commit -m "chore: delete packages/okf-core, its commands, lint rules, CI steps and the old agent skill"
```

---

### Task 5: Docs content

**Files:**
- Delete in `site/docs/`: `manifest.json`, `log.md`, `AGENTS.md`, `code-maps/` (folder), `platform/okf-core.md`, `platform/agent-skill.md`
- Delete in `site/versioned_docs/version-1.0.0/`: `manifest.json`, `AGENTS.md`, `code-maps/` (folder)
- Delete: every `index.md` under `examples/unity-project/` (9 files; they are the old "OKF code-project" indexes of the sample project)
- Modify: every `index.md` under `site/docs/` and `site/versioned_docs/version-1.0.0/` (remove the generated block; remove `okf_version` from the root one)
- Modify: the pages under `site/docs/platform/` that describe OKF behaviour (list from Step 3)
- Modify: `examples/unity-project/README.md` if it mentions the index files

- [x] **Step 1: Delete the generated and OKF-only files**

```bash
git rm -r -q site/docs/manifest.json site/docs/log.md site/docs/AGENTS.md site/docs/code-maps site/docs/platform/okf-core.md site/docs/platform/agent-skill.md
git rm -r -q site/versioned_docs/version-1.0.0/manifest.json site/versioned_docs/version-1.0.0/AGENTS.md site/versioned_docs/version-1.0.0/code-maps
git ls-files "examples/unity-project/**/index.md" examples/unity-project/index.md | xargs git rm -q
```

- [x] **Step 2: Strip the generated blocks and the version key**

Save this as a script in a temporary folder outside the repository and run it with the repository root as the argument:

```python
import glob, os, re, sys
os.chdir(sys.argv[1])
block = re.compile(r"(\r?\n)*<!-- okf:index -->.*?<!-- /okf:index -->", re.S)
for p in glob.glob('site/docs/**/index.md', recursive=True) + glob.glob('site/versioned_docs/**/index.md', recursive=True):
    s = open(p, encoding='utf-8', newline='').read()
    eol = '\r\n' if '\r\n' in s else '\n'
    n = block.sub('', s)
    n = re.sub(r'okf_version: "0\.2"\r?\n', '', n)
    n = n.rstrip('\r\n') + eol
    if n != s:
        open(p, 'w', encoding='utf-8', newline='').write(n)
        print('cleaned', p)
```

Check: `grep -rn "okf" site/docs/**/index.md site/versioned_docs` must print only lines of hand-written text (handled in Step 3), no marker and no `okf_version`.

- [x] **Step 3: Rewrite the text that describes the old behaviour**

List the remaining mentions:

```bash
grep -rniE "okf|manifest\.json|code-maps|code map|log\.md|AGENTS\.md|index block|okf:generate|okf:check|regenerat" site/docs site/versioned_docs/version-1.0.0 examples README.md
```

For each hit, apply the rule that fits. The page must describe the project as it is after this plan, in plain short sentences.

| What the text says | What to do |
|---|---|
| A save regenerates the index, the manifest, the code map or the change log | Replace with: a save writes only the changed page, after checking that the page header can be read and has a title. |
| A page must have `description`, `type`, `tags` or `resource`; the validator rejects a missing field, a broken link or an undeclared repository | Replace with: only `title` is required. `resource` and `sources` are optional links to the code a page describes. |
| How agents navigate by `index.md`, `manifest.json`, `AGENTS.md` or the code map; the agent skill; the registry | Delete the passage. Add nothing in its place; the new OKF Core arrives in phase 2. |
| The commands `okf:generate`, `okf:check`, the CI step "OKF validate", the package `packages/okf-core`, `scripts/okf.mjs` | Delete the passage, the table row or the list item. |
| A `sources:` entry in a page header that links to a deleted file (`packages/okf-core/...`, `scripts/okf.mjs`, `.agents/skills/docs-platform/...`) | Delete that one entry. If `sources:` becomes empty, delete the `sources:` key. |
| A `resource:` that links to a deleted file or folder | Point it at the page's real subject if one exists; otherwise delete the `resource:` line. |
| A Markdown link to `okf-core.md`, `agent-skill.md`, `log.md`, `AGENTS.md` or a code map | Remove the link and its sentence or list item. |
| Publishing a version "regenerates" the frozen copy | Replace with: publishing copies the Latest pages into the frozen folder and pins every code link to the commit of that day. |
| Decisions in `platform/decisions.md` that are only about OKF (format, index blocks, manifest, code maps, log) | Keep the numbered heading so later numbers do not shift, and replace the body with one line: `Removed on 2026-12-11 with the old OKF layer.` |
| Roadmap item "Push-triggered documentation updater" (it depends on the manifest and code maps) | Keep the heading and replace the body with: `Postponed. It needs the new index layer that phase 2 adds.` |
| `site/docs/index.md`, `site/docs/platform/index.md`: sentences such as "every page pins the code it describes so agents can jump from a page into the source" | Keep the meaning that pages link to code; remove the claim about agents. |
| `site/versioned_docs/version-1.0.0/README.md` and its pages | Change only what refers to a deleted file. It is a frozen copy; keep the rest. |

Run the grep again. Expected remaining hits: none in `site/docs`, `site/versioned_docs`, `examples` and `README.md`, except `regenerat` or "manifest" used for the unrelated components manifest (`components.json`).

- [x] **Step 4: Check that no page links to a deleted page**

```bash
npm run site:build
```

Expected: the build ends with `[SUCCESS]`. Docusaurus stops on a broken link if `onBrokenLinks` is `throw` in `site/docusaurus.config.js`; if it only warns, read the warnings and fix every broken link they name.

- [x] **Step 5: Commit** (only after Ray allows commits)

```bash
git add site/docs site/versioned_docs examples
git commit -m "docs: remove generated OKF files and text about the old OKF layer"
```

---

### Task 6: Final check

**Files:** none new.

- [x] **Step 1: Nothing may still use the old layer**

```bash
grep -rniE "okf" --include=*.ts --include=*.tsx --include=*.js --include=*.mjs --include=*.json --include=*.yml --include=*.pcss --include=*.css --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=.docusaurus --exclude-dir=.claude --exclude-dir=.ignored --exclude-dir=.examples --exclude=package-lock.json . 
grep -rliE "okf" site/docs site/versioned_docs examples README.md platform.config.js .agents .github
```

Expected: the first command prints nothing. The second prints nothing. Allowed leftovers elsewhere: `docs/design/*` and `docs/research/*` (history), and the frozen test pages under `services/editor/src/richtext/plate/markdown/__fixtures__/pages/` (test data; their text is not read by people; `platform__okf-core.md` stays because the round-trip test uses it for the padded inline code case).

- [x] **Step 2: The full set of gates**

```bash
npm run build -w @platform/contracts -w @platform/viewers -w @platform/auth -w @platform/content
npm run typecheck
npm run lint
npm test
npm run site:build
cd site && npx playwright test && npx playwright test -c playwright.dev.config.ts
```

Expected: every command ends without error; `npm test` reports 0 failed; all Playwright specs pass.

- [x] **Step 3: Try it by hand on the dev server**

Run `npm run site:start`, open a page, click Edit, sign in with a display name, change a sentence, save. Expected: `git status` shows exactly one changed file, the page. Then open a folder page (for example Systems), edit its introduction and save: one changed file, `site/docs/systems/index.md`. Undo both edits with `git checkout -- site/docs`.

- [x] **Step 4: Report to Ray**

Say what was removed, what was kept (code-link fields, link pinning, folder introductions), the test numbers, and the two known effects: folder pages no longer list their pages (the sidebar still does), and agents have no map of the docs until phase 2 adds the new OKF Core. Ask whether to commit (if not yet allowed) and whether to open a pull request. Do not push without a clear yes.
