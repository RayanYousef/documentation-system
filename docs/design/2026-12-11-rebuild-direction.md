# Rebuild direction (agreed with Ray on 2026-12-10 and 2026-12-11)

This file records what the project is for, what Ray decided, and the order of work.
It is the specification that the phase plans in this folder implement.
Read it before any phase plan.

## Why the project exists

Ray works in a large team made of several teams: Learning Experience, Quality and Unity developers.
The project is a documentation platform for such teams, and it is not only for Unity projects.

One feature passes through all the teams:

1. The Learning Experience team writes what the feature is (description, the models involved).
2. Developers build it. They need documentation to use it in Unity and to use its API in code.
3. The Quality team tests it.
4. The feature changes again later, so its version goes up.

Everyone, programmers and non-programmers, must have one place to return to: one source of truth.
So the platform needs good viewing, good editing, search, and versions.

Ray will publish the project in a public GitHub repository so other people can use and extend it.

## What exists today (checked on 2026-12-10)

- A Docusaurus site with search, frozen versions and 3D viewers.
- An in-place editor (visual mode like Notion, plus a raw mode) on every page.
- Comments on page text.
- Sign-in with a GitHub token typed by hand. Saves commit to GitHub from the browser. There is no server.
- Contracts, shared contract test suites and a lint rule for import boundaries.
- An old OKF layer (`packages/okf-core`) woven into saving, publishing, search and the editor.

The sign-in, open-editor and save path was run in a real browser with GitHub faked: 6 of 6 tests passed.

## Decisions

| Topic | Decision |
|---|---|
| Old OKF | Remove it completely. Later the project adopts Ray's own OKF Core (the `ray-okf-core` skill): a generated `index.md` per folder and one `overview.md` per folder with a version. |
| Content storage | Pages stay Markdown files in git. No database for content. |
| Sign-in | Not everyone has a GitHub account, so a small server is needed. Two sign-in ways, chosen in config: Google account (Ray's company uses Google) and email with password. Email with password is built first; Google sign-in needs a client ID that Ray creates in the Google Cloud console. |
| Server | Holds one GitHub token (a "docs robot" account), saves on behalf of the signed-in person with their real name on the change, and can keep the docs private. It runs on Ray's computer first, later on Ray's test server. |
| Extensible design | The new server uses a plugin model like DeepSeek Harness (Cordis): its parts (sign-in ways, storage) are loaded from config rows. On the website side each part (editor, comments, search, viewers) is one folder plus one config line and uses Docusaurus's own plugin system. Removing a part means deleting its folder and its line; the rest still builds. |
| Editor | The visual editor is the main one. Raw mode stays as a small switch for developers. |
| Feature page | One page per feature for all teams. A header card always visible on top (name, version, status, owner, two or three lines on what the feature is), then tabs by need (for example Overview, How to use, Technical, Testing, History). The page address remembers the open tab, and a search hit inside a tab opens that tab. |
| Versions | Each feature has its own version on its page (from the new OKF). A release freezes the whole documentation with Docusaurus and records which feature versions it contains. Feature numbers are not forced to match the release number. |
| Git tags | One tag per release (already done by publishing: `docs-v<version>`). No tag per feature version; the commit message names the feature and its new version. |
| Docker | The server is a normal Node program during development. A Docker file is added as packaging for the test server and for other people. |
| Trial content | The platform documents itself: this repository is the trial project. A real team project is connected later, from a local copy that is never pushed. |
| Postponed | Approval before a change goes live, team permissions, search improvements. |

## Phases

1. **Clean up.** Remove the old OKF, tidy the repository, make the config choices real (`auth.provider` and `content.backend` are ignored by the code today), all tests passing. Plan: `2026-12-11-remove-old-okf-plan.md` covers the OKF removal. Tidying and the config fix get their own short plan after it.
2. **Feature pages.** The header card and tabs layout, the new OKF Core on the docs, a version on each feature.
3. **Local server.** The server with the plugin design, email and password sign-in, then Google sign-in, private reading, saving to a local folder, and the Docker file.
4. **Real trial.** Use the platform's own docs as the trial, then a copy of a real project, then the test server.

Each phase gets its own plan when it starts. Phases 2 and 3 need a short design talk with Ray first.

## Choices made for the OKF removal (phase 1)

1. A save writes only the page that was edited. It still checks that the page header (frontmatter) can be read and has a title.
2. The code-link fields in a page header (`resource`, `sources`) stay as plain optional data. The generated code map is removed.
3. Pinning code links to a commit when a version is published stays. That code moves from the OKF package into the content service.
4. Folder pages (`index.md`) keep their hand-written introduction. Only the generated list is removed.
5. The work is on the branch `chore/remove-old-okf`. Nothing is pushed or merged until Ray says so.

## Status on 2026-12-11 (branch `feat/phase-1-tidy`)

| Phase | State | What exists |
|---|---|---|
| 1. Clean up | Done | Old OKF removed. `auth.provider` and `content.backend` choose the sign-in and the storage (`site/src/platform/backends.ts`). No module cache in the site's backend code. Comments work without the editor. `docs/extension-map.md` lists every seam. |
| 2. Feature pages | Done, first version | OKF Core on `site/docs`: an `overview.md` per folder, generated `index.md` lists and `manifest.json` (not in git; written before every build). A header card on `type: feature` pages. The open tab is kept in the address (`?tab=`), and a link to a heading in a closed tab opens it. A "Feature page" template (Overview, How to use, Technical, Testing, History; draft, 0.1.0). Version, status and owner in Page settings. A release lists the version of each feature and of the app (`docs/versions/<v>.json`, `features`). |
| 3. Local server | Done, first version | `services/server`: a plugin kernel loaded from config rows; email and password sign-in; Google sign-in (needs Ray's client ID); private reading; saving to a local folder with or without a commit, or to GitHub with a robot token; a site rebuild after each save. A Dockerfile and `docker/server.config.json`. |
| 4. Real trial | Started | The server runs this repository's docs (`npm run server -- start --config services/server/server.config.json`), and the Docker image builds and runs. A real team project and the test server are not done. |

### Choices made in phases 2 and 3

1. Generated `index.md` files are not kept in git. Saves from the browser change titles and descriptions, and a browser cannot run the generator, so a committed list would go out of date. The site writes the lists before every build (`site/scripts/okf-maps.mjs`, which leaves out a broken page and prints it), and CI runs the strict check (`npm run okf`).
2. A folder's page on the site is its generated list. The folder's text lives in `overview.md`, which is edited like any page but cannot be renamed or deleted.
3. Frozen version 1.0.0 keeps its hand-written folder pages; the generator leaves any version that has one alone.
4. The feature card replaces the plain title of a feature page. Its name is the page's `h1` unless the page body starts with its own `h1`.
5. Tabs without a `groupId` share the address key `tab`; tabs with a `groupId` use it as the key (Docusaurus behaviour).
6. The generator copy in `scripts/okf-generate.cjs` differs from the skill in one place: a block-list item that is a map (the `sources` entries) is ignored instead of refused. The same change belongs in the `ray-okf-core` skill.

7. The design has one source, `packages/theme/src/theme.ts`. It becomes `--theme-*` CSS variables; the site, editor, comments, viewers, search window and sign-in page read only those. A test (`scripts/theme-single-source.test.ts`) refuses a literal color or font anywhere else. Code colors on read pages still come from the Prism themes named in the site config.

### Still open

- Google sign-in needs a client ID from the Google Cloud console (Ray).
- A new page in a new folder has no `overview.md`; the build still works, but `npm run okf` fails until someone adds one. The New page dialog could offer to create it.
- `PageSettingsPanel.tsx` keeps a module-level cache of the page types in use.
- The server uses `spawn` with `shell: true` on Windows to run npm, which Node 24 warns about (DEP0190).

## Problems found that later phases must fix

- `site/src/platform/createContentBackend.ts` always builds the GitHub backend, keeps a module-level cache (`let cached`), and has a `catch` that drops the error.
- The lint rules allow `packages/contracts` to import the OKF package (this ends with the removal).
- There is no `docs/extension-map.md`; the "how to extend" guides live inside the site docs.
- Comments cannot be turned on without the editor (`features.editor && features.comments`).
- Repository hygiene: an untracked `website/` folder that holds only `docs/intro.md`, an untracked `docs/research/`, a `.ignored/` folder full of old review output, two old agent worktrees in `.claude/worktrees`, the same skills copied into `.agents/skills` and `.claude/skills`, and the folder name `cloud-documentation` against the repository name `documentation-system`.
- On a new machine, tests need three steps first: `npm ci`, a build of the packages, and `npx playwright install chromium`.
