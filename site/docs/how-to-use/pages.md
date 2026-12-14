---
type: guide
title: Adding, renaming and deleting pages
description: How to add a page from a template, rename or delete a page, change its settings, and which pages cannot be renamed or deleted.
tags: [guide, pages]
sidebar_position: 4
---

All of these are in the editor: click **Edit** on any page first.

## Add a page

1. Open a page in the folder where the new page should go, and click **Edit**.
2. Open **Page actions** and choose **New page in this folder...**.
3. Pick a template:
   - **Blank**: a title and one paragraph.
   - **Feature page**: a header card with version, status and owner, and the tabs Overview, How to use, Technical, Testing and History.
4. Fill in the fields:
   - **path**: the folder is filled in for you. Add a page name after it, for example `systems/weather`. You do not need to type `.md`; the line under the path shows the file the page is saved as. Type a new folder name in the path to make a sub-folder.
   - **title** and **description** (one sentence about the page).
   - **type**: for example `guide` or `reference`. A Feature page fills in `feature`.
5. Click **Create**. While something is missing, **Create** stays off and a yellow line above it says what to add. After you click it, a line in the edit bar says the page appears after the rebuild.
6. After a minute or two, reload. The page is in the sidebar, the folder page and search. Open it and click **Edit** to write it.

A new folder also needs an **Overview** page that says what the folder is about. Add one with the path `<folder>/overview.md`.

## Rename or delete a page

Open the page, click **Edit**, open **Page actions** and choose **Rename...** or **Delete...**. Both ask you to confirm. Links on other pages that pointed to the old name are not changed for you.

## Pages that are protected

- A folder's **Overview** page can be edited, but not renamed or deleted.
- A **folder page** (the list of pages in a folder) is made by the site and has no Edit button.
- Frozen versions, such as 1.0.0, cannot be edited.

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
