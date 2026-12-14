---
type: guide
title: Adding, renaming and deleting pages
description: How to add a page from a template, rename or delete a page, change its settings, and which pages cannot be renamed or deleted.
tags: [guide, pages]
sidebar_position: 4
---

Every page you can edit has three buttons above it: **+ New page**, **Edit** and **More ▾**. You do not have to open the editor first: each one asks you to sign in if you are not signed in yet.

## Add a page

1. Open the folder where the new page should go (click the folder in the sidebar), or any page in that folder.
2. Click **+ New page**. (In the editor, the same is in **Page actions** → **New page in this folder...**.)
3. Pick a template:
   - **Blank**: a title and one paragraph.
   - **Feature page**: a header card with version, status and owner, and the tabs Overview, How to use, Technical, Testing and History.
4. Fill in the fields:
   - **path**: the folder is filled in for you. Add a page name after it, for example `systems/weather`. You do not need to type `.md`; the line under the path shows the file the page is saved as. Type a new folder name in the path to make a sub-folder.
   - **title** and **description** (one sentence about the page).
   - **type**: for example `guide` or `reference`. A Feature page fills in `feature`.
5. Click **Create**. While something is missing, **Create** stays off and a yellow line above it says what to add.
6. A box in the bottom corner says **Rebuilding the site with your change**. After a minute or two it says **Your change is live**: click **Show it** to open the new page, then **Edit** to write it.

To make a new folder, type its name in the path, for example `systems/weather/rain`. Then add the folder's own page with the path `systems/weather/overview.md`: it says what the folder is about, it opens when someone clicks the folder, and the folder's pages are listed under it. Until a folder has one, it shows in the sidebar under its file name and has no page of its own.

## Rename or delete a page

Open the page, click **More ▾** and choose **Rename or move...** or **Delete...**. Both ask you to confirm. To move a page to another folder, rename it with the other folder in its path. Links on other pages that pointed to the old name are not changed for you. The same actions are in the editor under **Page actions**.

## Pages that are protected

- A **folder page** can be edited, but not renamed or deleted: every folder needs one.
- Frozen versions, such as 1.0.0, cannot be edited.

## When your change shows up

Every save, new page, rename and delete rebuilds the site. Until the rebuild is done (usually a minute or two), everyone else still sees the old site. The box in the bottom corner tells you where it is:

| The box says | What it means |
|---|---|
| **Rebuilding the site with your change** | Your change is saved; the site is being rebuilt. You can keep reading. |
| **Your change is live** | Click **Show it** to see it. |
| **The site could not be rebuilt** | Your change is saved, but the site did not update. Tell the person who runs the docs. |

## Page settings

Click **Page settings** in the edit bar to change:

| Setting | Meaning |
|---|---|
| Title | The name in the sidebar and at the top of the page. You can also type it on the page itself. |
| Description | One sentence that says what the page is for. It is shown in the folder page and in search. |
| Type | What kind of page it is: for example guide, reference, or feature. |
| Tags | Words that group pages; each tag gets its own list of pages. |
| Version, Status, Owner | On feature pages: shown on the header card. |
| Sidebar position | A number that sets the order in the sidebar. |
