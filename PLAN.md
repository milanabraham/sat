# SAT — Version 1 Delivery Plan

SAT is a 2D browser multiplayer hide-and-seek game (one Catcher hunts up to seven
Hiders for ten minutes). Version 1 targets a private-room game on the custom
"SAT Map 01 — Infopark Phase 1, Kochi" map.

## Architecture

| Package | Role |
| --- | --- |
| `shared/` | Map definition, colliders, hide zones, spawns, network types and tuning constants — imported by both client and server so they agree on geometry. |
| `server/` | Express + Socket.IO room authority: room codes, roles, phase clock, catch validation, reconnect grace, rematch. |
| `client/` | React 19 + Vite shell (landing, lobby, HUD) with a Phaser 3 scene for rendering and local movement. |

The server is authoritative for roles, phases, catching and who is visible. Clients
send their own position at 20 Hz; the server broadcasts a world snapshot every
100 ms. Hider positions inside a bush hide zone are withheld from the Catcher
until they come within the reveal radius.

## Map: SAT Map 01 — Infopark Phase 1

Design reference coordinates are 1672 × 941 and drawn at `MAP_SCALE` 1.5, giving
a 2508 × 1411 world. The map is original vector game art in `shared/src/map.ts`,
not a bitmap, so gameplay collision matches what is drawn.

Landmarks: Thapasya, Park Centre, Vismaya, Athulya, Lulu Cyber Tower 1,
Techscape, Infopark entrance (gatehouse + "INFOPARK PHASE 1" signs), Cafeteria and
the central roundabout. Supporting layers: roads (main / side / service), tree
clusters, bushes (hide zones), parked cars, benches, cafeteria tables, a gazebo,
low walls, a pond and the parking lot.

Layers derived from the same definition:

- `buildColliders()` — buildings, walls, pond and off-map bounds.
- `buildHideZones()` — bush patches the server and client both use for concealment.
- `buildSpawns()` — hider spread and the Catcher start near the roundabout.

To rework the layout, edit the spec arrays in `shared/src/map.ts`; collision,
spawns, hide zones and rendering all follow automatically.

## Implementation phases

1. **Foundation** — npm workspaces, TypeScript project references, shared types
   and constants. *Done.*
2. **Map** — Infopark Phase 1 definition, colliders, hide zones, spawns, Phaser
   renderer (ground, buildings, props, signs). *Done.*
3. **Server authority** — 6-character room codes, lobby/ready, role assignment,
   20 s hiding phase with a frozen Catcher, 600 s seeking phase, catch radius and
   cooldown, time-up and all-caught endings, spectator handling, 45 s reconnect
   grace, rematch. *Done.*
4. **Client loop** — Phaser scene, WASD/arrow input, virtual joystick for touch,
   interpolation of remote players, bush concealment, HUD (phase timer, role,
   players left, mute), results and rematch. *Done.*
5. **Verification** — server integration tests (`npm test`), typecheck and
   production build, browser smoke test at phone and desktop widths. *Done
   (browser check re-run after the final config change).*

## How to run

```bash
npm install        # first time only
npm run dev        # shared build, then API (:3001) + web (:3000)
```

Open http://localhost:3000, create a room, and join from a second tab or phone
on the same network with the room code. `npm run build && npm start` serves the
production build; set `PORT` for the game server and point `client/vite.config.ts`
proxy at it in development.

## Known limits for Version 1

- Rooms live in server memory; a server restart ends every game.
- Client-authoritative movement (server validates catches and range, not speed).
- No chat, no accounts, no persistent stats; no bot players, so a round needs two
  humans.
- Audio is synthesized in WebAudio and muted by default.
