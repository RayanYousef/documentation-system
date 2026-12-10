---
type: feature
title: Networking
description: How Skyforge keeps up to four crews in sync, from the authority model to late input from slow connections.
version: "1.2.0"
status: stable
owner: Networking team
tags: [networking, replication, multiplayer]
resource: https://github.com/RayanYousef/documentation-system/blob/main/examples/unity-project/Assets/Scripts/Net
sidebar_label: Overview
sidebar_position: 0
---

<Tabs>
<TabItem value="overview" label="Overview" default>

## What it does

Up to four crews play in one world. One player hosts the game, and the host's simulation is the truth. The other players send what they want to do, and the host confirms it.

Players see their own airship move at once. Everything else, such as damage and inventory changes, appears when the host confirms it.

</TabItem>
<TabItem value="how-to-use" label="How to use">

## Hosting and joining

1. One player chooses **Host** in the main menu. The game opens a session.
2. The other players choose **Join** and pick the session from the list.
3. When the host leaves, the session ends for everyone.

</TabItem>
<TabItem value="technical" label="Technical">

## Replication

State is sent in three tiers: hot (transforms, projectiles) at 30 Hz, warm (health, heat, crew positions) at 10 Hz, and cold (inventory, recipes, world state) only when it changes. The details are in [Sync Model](sync-model.md).

## Late input

The host rewinds hit checks for input that arrives late, up to a fixed cap. The rules and the tunables are in [Lag Compensation](lag-compensation.md).

</TabItem>
<TabItem value="testing" label="Testing">

## How to test

- Play with four clients on one machine with an added delay of 150 ms. Shots that look clean on a client must hit on the host.
- Disconnect a client during a fight. The host must keep running and the client must be able to join again.

</TabItem>
<TabItem value="history" label="History">

## Versions

- 1.2.0 - Warm state is sent at 10 Hz instead of 5 Hz.
- 1.1.0 - Lag compensation for cannon shots.
- 1.0.0 - Host-authoritative sync for up to four crews.

</TabItem>
</Tabs>

# Latest change

1.2.0 - Warm state is sent at 10 Hz instead of 5 Hz.
