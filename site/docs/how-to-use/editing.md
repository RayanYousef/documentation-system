---
type: guide
title: Editing a page
description: How to change a page where you read it - the Edit button, the edit bar, Visual and Raw modes, saving, and what happens after a save.
tags: [guide, editing]
sidebar_position: 2
---

## Start editing

Click **Edit** above the page, or **Edit this page** at the bottom. If you signed in on the site's sign-in page, the editor opens straight away. If you are not signed in yet, a small window asks for your email and password first. Leave **Remember on this device** ticked to skip it next time; untick it on a shared computer.

The buttons next to **Edit** (**+ New page** and **More ▾**) are explained in [Adding, renaming and deleting pages](pages.md).

The page turns into an editor in the same place. It still looks like the page, so you see the result while you type.

## The edit bar

A bar stays at the top while you scroll:

| Button | What it does |
|---|---|
| **Visual** / **Raw** | Switch between the page view and the plain text of the file. |
| **Page settings** | The page's description, type, tags and other details. See [Adding, renaming and deleting pages](pages.md). |
| **Page actions** | New page, rename, delete, and sign out. |
| **Unsaved changes** | Shows when you have changed something since the last save. |
| Message box | A short note about your change. It is kept with the change, like a commit message. |
| **Cancel** | Leave the editor. If you changed something, it asks first. |
| **Save** | Save the page. |

Below it, the formatting toolbar holds undo and redo, the text style (paragraph, headings, quote), bold, italic, code and strike-through, lists, and buttons to insert links, images, 3D models, tables, code, dividers, notes, tabs and components. Point at a button to see its name. [Blocks you can add](blocks.md) explains each one.

## Typing shortcuts

- **Ctrl + B**, **Ctrl + I**: bold, italic. **Ctrl + Z**, **Ctrl + Y**: undo, redo.
- Type `#` and a space at the start of a line for a heading (`##` for a smaller one).
- Type `-` and a space for a bullet list, `1.` and a space for a numbered list.
- Type three back-ticks for a code block.
- Type `/` on an empty line to open the insert menu, then type to filter it.
- Every block has a handle on its left: drag it to move the block.

## Visual and Raw

**Visual** is the normal mode. **Raw** shows the whole file as text: the settings at the top between the `---` lines, then the page in Markdown. Use Raw for things the visual editor does not offer. Switching back and forth does not change anything by itself.

If a page uses something the visual editor cannot write back safely, it opens in Raw with a short message. Nothing is lost.

## Saving

Click **Save**. The page shows your saved version, and a box in the bottom corner says the site is being rebuilt; it changes to **Your change is live** when the rebuild is done. The rebuild usually takes a minute or two (longer when many people save at once). Until then, other people still see the old page, and search does not know your change yet. Reload the page after a while to see the rebuilt site. If you click **Save** without changing anything, the editor closes and says "No changes to save."; nothing is saved and nothing rebuilds.

If someone else saved the same page after you opened it, nothing is overwritten. The editor says so and offers **Copy my version (Raw)** and **Reload latest**: copy your text, reload, and add your change again.

## Leaving without saving

**Cancel**, a click on another page, closing the tab or reloading all ask first when you have unsaved changes. Jumping to a heading on the same page does not.
