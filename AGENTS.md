# How to work in this repository

## The docs (site/docs)

The docs follow OKF Core: a generated `index.md` in every folder, and one hand-written `overview.md` per folder.

1. Run `npm run okf` first. It writes every `index.md` and `site/docs/manifest.json`. They are not kept in git; the site build writes them too.
2. Start at `site/docs/index.md`. Each line is one page or folder, with one sentence that says what it is.
3. To enter a folder, open the `index.md` it links to. Open `overview.md` to understand the folder.
4. Open a page only when its sentence matches your task.
5. Never edit `index.md` or `manifest.json`.
6. A new page needs frontmatter with `type`, `title` and `description` (one sentence, on one line). A new folder needs an `overview.md`.
7. When you change a feature, finish the change in its `overview.md`:
   - make the text describe the feature as it is now,
   - raise `version` (last number: a fix; middle: a new ability; first: a breaking change),
   - replace the `# Latest change` section with one line that starts with the new version.
8. Run `npm run okf` again and fix every problem it prints.
9. Name the new version in the commit message, for example `networking 1.3.0: add reconnect`.

## The code

- `docs/extension-map.md` lists every seam: what to implement and where to register it.
- The design (colors, fonts, sizes) is written only in `packages/theme/src/theme.ts`. Everywhere else use `var(--theme-...)`; never a literal color or font.
- Checks before a commit: `npm run typecheck`, `npm run lint`, `npm test`.
- Design notes and plans are in `docs/design/`.
