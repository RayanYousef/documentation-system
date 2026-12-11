# Extension map

Where to plug in when you add something. Each row names the contract, its shared test suite, and the one place that chooses an implementation.

## Contracts (in `packages/contracts`)

| Contract | What it is for | Shared test suite | Implementations | Chosen in |
|---|---|---|---|---|
| `AuthProvider` | Signing a person in and checking who they are | `describeAuthProviderContract` | `GithubTokenProvider`, `MockAuthProvider`, `ServerAuthProvider` (`services/auth`) | `site/src/platform/backends.ts`, by `auth.provider` in the platform config |
| `ContentBackend` | Reading and saving docs pages | `describeContentBackendContract` | `GithubBrowserBackend`, `HttpContentBackend`, the server's local and GitHub backends (`services/content`) | `site/src/platform/backends.ts` by `content.backend`; on the server, by the `content-*` row |
| `CommentStore` | Reading and writing page comments | `describeCommentStoreContract` | `GithubCommentStore`, `HttpCommentStore`, `LocalCommentStore` | `site/src/platform/backends.ts`; on the server, by the `comments-*` row |

To add a new sign-in system, content store or comment store:

1. Write the implementation in its own file in the matching service.
2. Start its test file with the shared suite for the contract.
3. Add one case to the `switch` in `site/src/platform/backends.ts`, and the new choice to `packages/contracts/src/platform-config.ts`.

## Server plugins (in `services/server`)

The server is built from config rows. `catalog()` in `services/server/src/main.ts` is the only place that names the plugins.

| Plugin | Provides | Config file key |
|---|---|---|
| `http-server` | `routes`, `listener` | `port`, `host` |
| `sessions` | `sessions`, `signInMethods` | `secretFile`, `maxAgeHours`, `secureCookies` |
| `events` | `contentChanged` | none |
| `auth-password` | one sign-in method | `usersFile` |
| `auth-google` | one sign-in method | `clientId`, `allowedDomains`, `allowedEmails`, `role` |
| `content-local`, `content-github` | `content` | see `services/server/src/plugins/storage.ts` |
| `comments-local`, `comments-github` | `comments` | see the same file |
| `content-api`, `comments-api` | HTTP routes for the editor | `readers`, `publish` |
| `site` | serves the built site, private or public | `dir`, `basePath`, `private`, `title` |
| `site-builder` | rebuilds the site after each save | `siteDir`, `outDir`, `command`, `delayMs`, `env`, `buildOnStart` |

To add a server feature, for example a new sign-in method:

1. Write a plugin in `services/server/src/plugins/`. It reads its own config with the strict readers in `config.ts`.
2. Add it to `catalog()`.
3. Add a row to the config files that should use it.
4. Add a case to `services/server/test/boot.test.ts`, including a refused config.
5. Add a row to the table above.

## Design (in `packages/theme`)

`packages/theme/src/theme.ts` is the one place for colors, fonts, sizes and corner radius, for light and dark. To change the design, edit that file and rebuild; nothing else needs a change.

- The site, the editor, the comments, the viewers and the search window read the `--theme-*` CSS variables that `themeStylesheet()` makes from it. The server's sign-in page gets the same variables.
- New styles use `var(--theme-...)`. A literal color or font outside `packages/theme` fails `scripts/theme-single-source.test.ts`.
- A new design value: add the field in `theme.ts`, give it a variable in `packages/theme/src/stylesheet.ts`, then use the variable.

## Site and editor

| To add | Plug into |
|---|---|
| A 3D or media viewer | A new component in `packages/viewers`, exported from its index, and registered in the site's MDX components |
| A component that writers can insert | `site/src/components`, plus its entry in the components manifest that the editor reads |
| A sign-in form for a new auth provider | A panel in `services/editor/src/inplace/signInPanels.tsx` keyed by the provider id |
