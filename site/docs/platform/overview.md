---
type: group
title: Platform
description: How the documentation platform itself is built and how to extend it; read it when you change the platform rather than the game docs.
sidebar_label: Overview
sidebar_position: 0
---

How the documentation platform itself is built: the packages and services behind this site, the contracts they implement, the rules that keep them apart, and the steps for adding a new auth provider, content backend, service, viewer or deploy target. Read this folder when you are changing the platform rather than writing project documentation; every page links to the code it describes.

Start with [Architecture](architecture.md) for the map, then the component page that matches the folder you are editing. The [Extending](extending/overview.md) guides list the contract, test, composition root, config field and boundary rule involved in each kind of change. The normative source for all of this is the design specification at [`docs/design/2026-09-06-documentation-platform-design.md`](https://github.com/RayanYousef/documentation-system/blob/main/docs/design/2026-09-06-documentation-platform-design.md).
