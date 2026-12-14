---
title: Roadmap
description: Shows which Phase 2 plans shipped as the docs server and how, what is still open (a deploy workflow for the server, the push-triggered documentation updater), and the editor's known minor issues.
type: reference
tags: [platform, roadmap, phase-2, hono, gate, docker, updater]
resource: https://github.com/RayanYousef/documentation-system/blob/main/docs/design/2026-09-06-documentation-platform-design.md
sources:
  - resource: https://github.com/RayanYousef/documentation-system/blob/main/services/content/src/http/serveContentBackend.ts
  - resource: https://github.com/RayanYousef/documentation-system/blob/main/services/auth/src/GithubTokenProvider.ts
sidebar_position: 12
---

Phase 1 (shipped) is the static composition documented in [Architecture](architecture.md). Phase 2 adds a server; the design rule is that nothing built in Phase 1 is rewritten, only mounted. Each item below names the spec section it comes from and the extension guide that applies.

## Phase 2

Most of Phase 2 shipped as the [docs server](server.md) (version 0.1.0), built a little differently from the original plan:

| Planned | What shipped |
|---|---|
| Password provider from GitHub secrets (spec 4.3) | Email and password from a users file (scrypt hashes, `add-user` command), plus Google sign-in for listed domains; `ServerAuthProvider` in `services/auth`. |
| Server-side content service in a Hono shell (spec 4.4, 4.8) | One Node process built by a small kernel (`packages/kernel`) from config rows: content routes, auth routes, the site and a site builder that rebuilds after every change. |
| Gate for private viewing (spec 4.6) | `site` with `private: true`: readers who are not signed in get the sign-in page. |
| Docker or Node deployment (spec 4.8) | A `Dockerfile` and `npm run server`; no deploy workflow yet. The trial server runs it with a script on the host. |

Still open:

### Deploy workflow for the server

A workflow that builds the server image on push to `main`, next to `deploy-pages.yml`. Guide: [Add a deploy target](extending/add-deploy-target.md).

### Push-triggered documentation updater (spec 4.11)

Postponed. It needs the new index layer that phase 2 adds.

## Editor: known minor issues

Carried over from [Editor service](editor.md); none blocks daily use.

- While editing, code blocks have no title bar or copy button, and headings have no anchor links.
- Tables keep the editor's own table chrome with the page's cell styling.
- The frontmatter form has no `sources` field; edit them in Raw.
- The New page dialog derives its default `resource` from the first `codeRepos` entry only.
- A failed `components.json` fetch falls back to the bundled component list without telling the user.
- Sign-in on the GitHub Pages site needs a fine-grained token pasted by hand; teams that do not want that use the [docs server](server.md), which signs people in with an email and password or Google.

## Not planned

Modifying an existing provider or backend to accommodate a new mechanism. Extensions are new implementations of existing contracts, registered in a composition root and proven by the contract suites.
