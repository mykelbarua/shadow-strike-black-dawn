# SHADOW STRIKE: BLACK DAWN

An original single-player tactical action game set in the coastal nation of Vardona. Captain Arin Vale, an operations division soldier, hunts the Dominion Front for answers about the stolen Helios Core.

**Version 0.4.1 implements three connected, independently playable operations** — Silent Landing, Broken District, and The Underground Signal. Level 3 follows Metro Line C-9 into Orpheus, with a skippable opening, crash survival, alternate routes, persistent survivor and relay choices, conditioned subjects, Warden Kade, and a mission report. Siege of Iron Harbor and Black Dawn remain future work. This branch is local only; no Level 3 push or deployment has been performed.

## Run locally

Requires Node.js 20.19+ or 22.12+ to build, and a current desktop or mobile browser with WebGL 2 and hardware acceleration. Development was validated with Node.js 26.13.0.

```sh
npm install
npm run dev
```

Open the local address printed by Vite. It normally uses `http://127.0.0.1:5173`; Vite chooses the next port if that port is occupied.

Build and preview the production game:

```sh
npm run build
npm run preview
```

Preview normally uses **http://127.0.0.1:4173**. Do not open `index.html` with a `file://` URL. No internet connection is required after npm dependencies are installed. Runtime assets, procedural textures, fonts, and synthesized sounds need no remote services.

## Missions

Mission selection offers all three operations from a fresh save; no previous completion is required. Each card shows the location, duration estimate, recommended loadout, difficulty, completion state, best time, and evidence count, plus a loadout editor (2 primary weapons, 1 sidearm, 1 melee weapon). Progress lives in `localStorage` under `shadow-strike.progress.v1` with schema versioning, legacy migration, corruption backup, and JSON import/export on the selection screen.

- **Level 1: Silent Landing** (~5–10 min). Break the coastal cordon at Warden Coast / Gate 03. Extract at the north gate.
- **Level 2: Broken District** (15–25 min target). Search the evacuated Aster Ward residences, survive a junction ambush, cross the market, descend into the utility trunk, raid the Dominion field command post for the Helios manifest, and reach the extraction beacon. Seven stages with checkpoints; works standalone via an optional, skippable recap.

- **Level 3: The Underground Signal** (25–35 min design target, unmeasured). Survive the derailment with a limited P-9 and blade, recover a primary, cross Platform Zero, choose an Echo Tunnel route, meet survivors, inspect the Helios research, disable three independent containment nodes, expose False Maya, counter Kade’s three phases, commit a final relay outcome, and board the surface elevator. The five optional fragments remain explicitly unverified memories. Recorded dialogue is represented by speaker subtitles and local procedural effects.

Difficulties tune incoming damage, enemy accuracy, and ordinary reserve ammunition: Story / Normal / Veteran. Level 3 deliberately uses its own limited survival starting loadout rather than the selection loadout editor.

Completing Level 1 or Level 2 shows **Replay Level N — mission name** and **Proceed to Level N+1 — mission name**. Proceed loads the next operation directly with the current difficulty and that mission’s saved loadout; it skips mission selection and the extra briefing confirmation. Level 3 starts its skippable train opening directly. Defeat offers Retry for the current level. Level 3 is the last playable level: it offers Replay Level 3 and states that Level 4 — Siege of Iron Harbor is not available yet.

## Expanded arsenal and ammunition

The arsenal contains **11 guns plus the CQC blade**. New firearms are **Atlas BC-6** (36-round burst carbine), **Cyclone AS-8** (10-shell automatic shotgun), and **Rapier MP-12** (24-round automatic machine pistol). All three are selectable in the Level 1–2 loadout editor. Level 3 has labeled recovery pickups at Platform Zero, the shelter and the Signal Chamber. Recovery equips the gun; at capacity it replaces a weapon in the matching primary/sidearm category while retaining the blade and survivor handoff commitments.

Ordinary starting reserves are about 50% larger; reserve limits leave room for Story difficulty and field resupply. Level 3 now starts with **12 loaded / 48 reserve pistol rounds**, recovers the Kestrel with **30 / 120**, and its optional suppressed Hornet with **32 / 128**. Ten additional ammunition caches cover the coast (2), district (3) and underground (5), including the pre-boss area. Caches replenish matching **carried** guns up to their reserve limits. A full or unmatched cache remains available. Used caches and carried field guns restore through existing checkpoints; old saves keep their recorded ammunition rather than receiving a free refill.

## Desktop controls

| Control | Action |
| --- | --- |
| Arrow keys | Move relative to camera |
| Mouse | Look |
| Tab / Left mouse | Fire; automatic weapons support hold |
| Right mouse, held | Aim; movement slows |
| Shift, distinct press | Switch to next equipped weapon |
| X, held | Sprint, consuming stamina |
| Left/right Ctrl, held | Crouch |
| C | Toggle crouch |
| Space | Jump; low cover can be jumped onto |
| R | Reload from limited reserve ammunition |
| 1 / 2 | Direct-equip the first / second loadout weapon |
| Mouse wheel | Cycle equipped weapons |
| B | Cycle supported fire modes |
| V | Toggle first-person aiming preference; takes effect while aiming |
| Q | Switch camera shoulder |
| E | Interact: evidence, supplies, alarm relay, extraction |
| L / M / H | Flashlight / mission map / route hint |
| G | Level 3 tactical gear menu; choose equipment, then confirm |
| Shift → Blade, then fire | Use the carried CQC blade (F remains reserved) |
| Esc | Pause/release mouse; close settings/manual first when open |
| F3 | Toggle performance readout |

Keyboard bindings are remappable in Settings with conflict detection and **Restore Defaults**; prompts, hints, and the manual follow your bindings. Tab fires only during active gameplay — menus retain normal Tab navigation. Losing focus pauses and clears input.

## Mobile controls

Touch controls appear automatically on phones/tablets or after touch interaction. Landscape is recommended; portrait is also supported.

- Drag the **left stick** to move. Small deflections walk more slowly.
- Drag the **right side** to look. Hold **FIRE** to shoot; drag it while holding to turn and shoot together.
- Tap **AIM** or **SPRINT** to toggle. Firing cancels touch sprint; aiming and sprinting are mutually exclusive.
- Tap **CROUCH**, **JUMP**, **RELOAD**, **RIFLE**, **PISTOL**, or **CYCLE** for their actions; **VIEW**, **SHOULDER**, and **MODE** change aim view, shoulder, and fire mode.
- **MAP** and **ROUTE** open the tactical map and toggle route hints; the interaction button appears for nearby items or exits. Level 3 adds **GEAR** for the confirmed equipment menu. Tap **Ⅱ** to pause.
- Adjust **Touch sensitivity** separately in Settings. New touch devices default to **Low** graphics unless a saved preset exists.

Touch movement, look, and firing support multiple simultaneous fingers. Pause, focus loss, rotation/resize, and restart clear held input. Real device performance varies; physical iOS/Android playtesting is still recommended.

## Navigation

Press **M** (or the touch MAP button) for the mission map: player heading, current objective, extraction, named areas, accessible routes, and discovered supply/evidence marks with a legend. Enemy positions are never revealed. **Show Route Hint** (H / touch ROUTE) draws a collision-aware path to the objective; the optional minimap and world objective markers can be hidden in Settings.

## Level 3 saves, choices and equipment

Progress schema v2 stays under `shadow-strike.progress.v1` so existing saves are discovered. Older progress migrates with an exact-byte backup; earlier mission records and v1 checkpoints remain supported. Export progress before moving between builds. No cloud sync is used.

Confirmed route, survivor/weapon handoff, and final relay choices live outside disposable checkpoints. Replay retains them; restart or loading an older checkpoint cannot select another canonical relay outcome or duplicate its reward. Use an exported backup or a separate browser profile for an independent choice playthrough. A handed-over primary stays unavailable; the pistol and blade remain usable. Checkpoints retain battery, spent gear charges/cooldowns, evidence, access state and subject outcomes. Active timed gear effects end on reload.

The shelter kit is optional. Thermal (3 charges), EMP (2), jammer (2), stun (3), sensor (2), flare (2), and service charge (1) have target/cooldown limits shown in G / GEAR. Invalid targets do not consume charges. The mask bypasses authored gas damage; a clear walkway and cycling vents provide a route without it. Empty flashlight charge leaves dim emergency illumination. Kade can be defeated through the marked environmental controls without ammunition or optional equipment.

The underground map shows the current floor and coarse discovered areas. Unseen areas and enemy positions stay private; camera/gear disclosures are brief and local. Physical signs and lamps support navigation with minimap and objective markers off.

## Enemies

Level 1 holds a six-rifleman coastal guard. Level 2 authors **30 Dominion units** — 12 riflemen, 5 assault gunners, 4 marksmen, 3 shield troopers, 3 technicians, 2 heavies, 1 field commander — activated in staged groups with at most 10 fully simulated at once. Archetypes behave differently: snipers telegraph with a scope glint; shields block frontal body shots (headshots bypass); heavies shrug off body fire but take bonus headshot damage; commanders extend squad call radius; grenadiers throw limited, telegraphed grenades (max 2 in flight, 9 s cooldown) that blast players out of cover. The alarm relay item cuts squad calls at the source.

## Implemented

- Locally bundled Three.js, Vite, HTML/CSS, and JavaScript ES modules; no runtime network dependencies.
- Three procedural mission environments: rainy night harbor, dusk Broken District, and the C-9/Orpheus underground complex (per-mission sky/fog/sun/exposure, emergency beacons, sweeping searchlights, flickering interiors, smoke columns, drifting dust, wet-road puddles).
- Articulated procedural characters; walk/sprint/crouch/jump with elevation support (rooftop stairs, below-street service bay), layered height-aware collision and navigation.
- Twelve weapons (11 firearms, including the Atlas burst carbine, Cyclone automatic shotgun and Rapier machine pistol, plus the CQC blade) with headshot zones, range falloff, moving/aimed accuracy, movement penalties, pellet patterns, melee reach, per-kind procedural models and synthesized audio; typed ammunition with reserve limits and resupply caches.
- Enemy AI: patrol, suspicion, investigation, alert, search, cover use, retreat, limited squad communication through the roster, sound investigation, roster-based kill accounting, and checkpoint restoration by stable ID.
- Mission flow: briefings and skippable recap, seven district stages, evidence collection, supply caches, alarm relay, safe checkpoints (never while threatened), and a mission-completion sequence linking to the next operation.
- Navigation: mission map, route hints, minimap, objective markers, compass, legend, and per-mission map metadata shared with world routing.
- Save system: versioned progress (completion, best times, difficulty, loadouts, unlocks, evidence, checkpoints), corruption backup, storage-unavailable fallback, strict JSON import/export.
- HUD: health/armor/stamina, weapon/ammo/fire mode with full slot list, detection meter, compass, objective, interaction prompts, damage vignette, hit/kill markers, performance readout.
- Low/Medium/High presets (resolution scale, shadows, far plane, rain/effect budgets), FOV, sensitivities, invert Y, reduced motion, volumes, mute, minimap/marker toggles — all applied immediately and persisted.
- Original Web Audio synthesis for weapons per kind, reloads, footsteps, impacts, explosions, alerts, region ambience, and a restrained drone; audio starts after user interaction and degrades to silence gracefully.
- Instanced environment details, merged rigid model parts, shared geometry/materials, fixed effects/rain pools, `InstancedMesh` buffer disposal, and explicit per-mission teardown.

## Project structure

```text
src/
  main.js                     Bootstrap, startup fallback, diagnostics
  core/                       Game orchestration, settings, save system
  input/                      Bindings, keyboard/mouse/multitouch, pointer lock
  player/                     Movement, health/armor, camera
  combat/                     Weapon handling, hitscan, resupply
  ai/                         Archetypes, encounter manager, navigation
  world/                      Harbor, District, C-9/Orpheus sections, flows, collision
  rendering/                  Renderer, articulated models, pooled effects
  audio/                      Original Web Audio synthesis and ambience
  ui/                         Menus, mission select/map, HUD, settings, results
  data/                       Mission, weapon, and enemy definitions
  style.css / mobile.css      Desktop and touch interfaces
public/
  favicon.svg                 Original insignia
  assets/README.md            Asset policy and replacement points
tests/
  *.test.js                   Node unit/regression tests
  browser.html                Development-only deterministic frame harness
  browser-integration.js      Browser gameplay/UI integration suites
process.md                    Step-by-step development log
VALIDATION.md                 Validation record and limitations
```

The development harness is not an entry point in the production build. The production bootstrap exposes a read-only `window.shadowStrike.snapshot()` diagnostic object; it cannot change gameplay state.

## Verification

```sh
npm test
npm run build
npm run preview
```

See [VALIDATION.md](VALIDATION.md) for actual checks, results, and environment limitations, and [process.md](process.md) for the step log and ordered local commits. **Play at the root URL, never `/tests/browser.html`.** The latter is a labeled deterministic harness and appears frozen unless a suite advances frames.

Development suites are exposed by `tests/browser-integration.js`. Run stateful suites sequentially, never with `Promise.all`. Level 3 adds `runCampaignPathIntegration`, `runOpeningIntegration`, `runSurvivalIntegration`, `runPlatformIntegration`, `runUndergroundMapIntegration`, `runEchoIntegration`, `runSurvivorsIntegration`, `runGearIntegration`, `runSignalIntegration`, `runContainmentIntegration`, `runFalseMayaIntegration`, `runKadeIntegration`, `runRelayIntegration`, `runEndingIntegration`, and `runUndergroundPolishIntegration`. `probeUndergroundInteractions()` checks collision-free approach positions. Existing mission, district, weapons, encounters, input, UI and mobile suites remain available. The frame harness verifies state transitions and synthetic inputs; it does not establish native pointer lock, physical touch feel, FPS or a human playthrough’s pacing.

## Static hosting

`npm run build` creates `dist/`. Upload **the contents of `dist`** to an ordinary static host (GitHub Pages, Cloudflare Pages, Netlify, Vercel, itch.io HTML5, or another static server). `vite.config.js` uses `base: './'`; JS/CSS/favicon paths are relative, supporting subdirectories. The game uses internal state rather than URL routes, so no SPA routing fallback is required.

## GitHub and automatic Vercel deployments

The dedicated private repository is [mykelbarua/shadow-strike-black-dawn](https://github.com/mykelbarua/shadow-strike-black-dawn). Its `main` branch is connected to the existing Vercel project, so pushes to `main` rebuild **https://shadow-strike-black-dawn.vercel.app/** automatically on the Hobby plan.

To publish from this workspace after committing the game's files on the task branch, run from the parent repository root:

```sh
git subtree push --prefix="SHADOW STRIKE BLACK DAWN" https://github.com/mykelbarua/shadow-strike-black-dawn.git main
```

Do not push the parent repository's unrelated projects to the dedicated game repository. `.vercel/`, dependencies, build output, and environment files are ignored. **Local v0.4.1 has not been pushed or deployed.** Publishing requires explicit approval; the earlier deployment history does not authorize another push.

## Known limitations and later phases

- Levels 4–5 (Siege of Iron Harbor and Black Dawn), Maya’s rescue and the full campaign finale are future work. Level 3 prepares explicit Iron Harbor carryover flags.
- Level 3 gear is bounded and stylized: thermal/sensor provide local contact readouts rather than a full thermal shader; EMP/jammer affect authored systems; the spotting drone and boss drone are supporting devices. No vehicles, general-purpose destruction, or free-aim throwable physics.
- The survivor surface branch records departure rather than an escort mission. False Maya changes scale/color/material, not photoreal facial animation. The ending reveals Iron Harbor through authored dialogue/title treatment rather than a playable harbor scene.
- No prone, vault animation, ladders, leaning, fall damage, bleeding, or suppression. Jumping onto low cover is implemented; an authored vault system is not.
- Enemy pathfinding uses a layered grid; no dynamic navmesh or coordinated multi-squad flanking. Cover seeking is basic. Enemy body discovery is not implemented.
- Models use procedural rigid-part animation, not skeletal motion capture. First-person aim hides the character and uses a reticle; there is no separate first-person weapon model.
- Atmosphere is stylized procedural geometry. Puddles/water approximate reflective surfaces; no ray tracing, planar reflections, bloom, or post-processing pipeline.
- Graphics presets are real; independent texture/effects/shadow/AA controls and a frame-rate cap are future work. Browser/device pixel ratio affects final resolution.
- Progress saves cover missions, evidence, checkpoints, loadouts, and settings. No campaign save slots, Continue chain across a whole campaign, or cloud sync.
- Desktop mouse/keyboard and mobile touch are supported. Subtitle size, darkness visibility, camera shake and reduced motion are adjustable. No gamepad or separate recorded-dialogue volume.
- 60 FPS Medium / 30 FPS Low are targets, not verified hardware claims. The embedded test browser suppressed animation frames, so sustained FPS, native pointer lock, physical multitouch, and subjective audio/visual quality still need testing in a foreground browser.
