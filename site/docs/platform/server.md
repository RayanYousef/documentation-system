---
type: feature
title: Docs server
description: The small server that signs people in with an email or a Google account, keeps the docs private, saves pages on their behalf and rebuilds the site.
version: "0.1.1"
status: draft
owner: Ray
tags: [platform, server, auth, docker]
resource: https://github.com/RayanYousef/documentation-system/blob/main/services/server
sidebar_position: 9
---

<Tabs>
  <TabItem value="overview" label="Overview" default>
    Not everyone on the team has a GitHub account, so the docs server signs people in itself. It holds one GitHub token (a "docs robot" account) or writes to a local folder, saves each change with the real name of the person who made it, and rebuilds the site after every save. It can keep the whole site private, so only people who are signed in can read it.

    The site uses the server when `platform.server.config.js` is the platform config: `auth.provider` is `server` and `content.backend` is `http`.
  </TabItem>

  <TabItem value="how-to-use" label="How to use">
    **Start it on your computer.** Run `npm run server -- start --config services/server/server.config.json` from the repository root. The first start builds the site, which takes a minute. Then open `http://localhost:4000`.

    **Add a person.** Run `npm run server -- add-user --users .data/users.json --email someone@example.com --name "Their Name" --role editor`. The command asks for the password. Use `--role viewer` for someone who may read but not save.

    **Sign in.** Choose Edit on any page. The sign-in form asks for the email and the password, or offers the Google button when Google sign-in is turned on.

    **Run it with Docker.** Build the image with `docker build -t docs-server .` and run it with `docker run -p 4000:4000 -v docs-data:/data docs-server`. Users, the session secret and the built site live in the `/data` volume. Add the first person with `docker run --rm -it -v docs-data:/data docs-server add-user --users /data/users.json --email someone@example.com --name "Their Name" --role editor`. In Git Bash on Windows, run `export MSYS_NO_PATHCONV=1` first, or Git Bash changes `/data/users.json` into a Windows path.
  </TabItem>

  <TabItem value="technical" label="Technical">
    **Plugins from config rows.** The server is built by a small kernel (`packages/kernel`) from the rows of a JSON config file. Each row names a plugin and its settings; a row with `"disabled": true` is checked but not started. `catalog()` in `services/server/src/main.ts` is the only place that names the plugins. The list of plugins and their settings is in `docs/extension-map.md` in the repository.

    **Sign-in.** `auth-password` checks a users file (scrypt hashes, written by `add-user`). `auth-google` checks a Google ID token with Google and accepts only the listed domains or addresses. Both give a session cookie and a token; the site sends the token as a Bearer header.

    **Saving.** `content-local` writes to the site folder and can commit with git; saving a page that did not change makes no commit and still succeeds; `content-github` writes through the GitHub API with the robot token named by `tokenEnv`. Either way the author of the change is the signed-in person, never what the browser sends. A viewer's save is refused.

    **Rebuilds.** `site-builder` runs the site build a few seconds after the last save into a new folder and swaps it in when the build succeeds. `GET /api/site/build` tells the state and the last error.

    **Private reading.** With `site` set to `private: true`, a person who is not signed in gets the sign-in page instead of the docs.
  </TabItem>

  <TabItem value="testing" label="Testing">
    **Boot test.** `services/server/test/boot.test.ts` starts the real server from real config rows for every case: refused configs, sign-in, saving, refusals, rebuilds and private reading. Only Google and the build command are faked.

    **Browser test.** `npx playwright test -c playwright.server.config.ts` in `site/` starts a real server on this repository's docs, signs in as an editor and as a viewer, saves a page and waits for the rebuild.
  </TabItem>

  <TabItem value="history" label="History">
    0.1.1 - Saving a page with no changes no longer fails with a git error.

    0.1.0 - First version: email and password, Google sign-in, private reading, local and GitHub saving, rebuilds and a Docker image.
  </TabItem>
</Tabs>

# Latest change

0.1.1 - Saving a page with no changes no longer fails with a git error.
