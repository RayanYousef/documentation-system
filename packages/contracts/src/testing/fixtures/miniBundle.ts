import type { CodeRepoRef } from '../../platform-config.js';

export const MINI_CODE_REPOS: CodeRepoRef[] = [
  { owner: 'acme', repo: 'game', defaultRef: 'main', label: 'Game', pathPrefix: '' },
];

const blob = (p: string) => `https://github.com/acme/game/blob/main/${p}`;

/** A small, valid docs folder: a root folder page, one sub-folder with its folder page, two pages. */
export const MINI_BUNDLE: Record<string, string> = {
  'index.md': `---
title: Mini Docs
sidebar_position: 1
---

A tiny bundle used by tests. It documents one gameplay system and one guide.
`,
  'getting-started.md': `---
title: Getting Started
description: Read this first to build and run the game locally.
type: guide
tags: [onboarding]
resource: ${blob('README.md')}
sidebar_position: 1
---

Clone the repo, open it in Unity, press Play. See [Inventory](systems/inventory.md).
`,
  'systems/index.md': `---
title: Systems
sidebar_position: 2
---

Runtime systems of the game.
`,
  'systems/inventory.md': `---
title: Inventory
description: Explains how items are stored and which service API changes a player's inventory.
type: system
tags: [inventory, gameplay]
resource: ${blob('Assets/Scripts/Inventory')}
sources:
  - resource: ${blob('Assets/Scripts/Inventory/InventoryService.cs')}
sidebar_position: 1
---

All mutations go through InventoryService.
`,
};

/** A valid new page for the mini bundle (used by write/create tests). */
export const NEW_PAGE_TEXT = `---
title: Combat
description: Describes the damage pipeline used whenever anything takes damage.
type: system
tags: [combat]
resource: ${blob('Assets/Scripts/Combat')}
sidebar_position: 2
---

Every hit becomes a DamageEvent.
`;

/** Missing "title": must be rejected with VALIDATION. */
export const INVALID_PAGE_TEXT = `---
description: A page with no title.
resource: ${blob('Assets/Scripts/Broken')}
---

Body.
`;
