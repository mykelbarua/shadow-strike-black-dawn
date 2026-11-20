# SHADOW STRIKE: BLACK DAWN — Level 2 Development Process Log

**Task:** Add a connected but independently playable Level 2 "Broken District", improved navigation, additional enemies and weapons, and the revised desktop controls — following the approved 10-step plan (Steps 0–10), one local commit per completed step.

**Rules in effect:** local commits only; no pushes, pulls, or any remote operation; unrelated parent-repository changes untouched; every step tested before its commit.

**Branch:** `feat/broken-district-local` (local only). Baseline branch was `feat/shadow-strike-mobile` at `87d96bb`.

---

## Step 0 — Baseline inspection and execution ✅

- Verified clean game folder on `feat/shadow-strike-mobile` at `87d96bb`; unrelated parent changes (`Boipoka-Store`, `Test_vyceai/`, `probes*.py`, `verify_providers_connectivity.py`) identified and excluded from all task commits.
- Created local task branch `feat/broken-district-local`.
- Ran the existing suite: **15/15 Node tests**, 24/24 desktop gameplay checks, 15/15 UI checks, 43/43 mobile checks (fresh load), production build OK, production preview assets HTTP 200, zero console errors.
- Recorded baseline controls (WASD movement, mouse fire, Shift sprint, X shoulder) and rendered budget (~309 draw calls / ~14.8K triangles title scene).
- No source changes; no commit (no empty commit per plan).

**Result: baseline healthy. Proceeded to Step 1.**

---

## Step 1 — Input-system refactor ✅

Commit: `8cb5b26` — `feat(input): add arrow movement and keyboard combat controls`

- New `src/input/bindings.js`: requested defaults — **Arrow keys** move, **Tab** fire, **Shift** next weapon, sprint moved to **X**, shoulder to **Q** (resolving the Shift conflict); validated `sanitizeBindings` with per-action merging, conflict rejection, reserved Escape pause.
- `InputManager`: semantic `actionDown` / `consumeAction` / `pressAction` / `bindingLabel` / `setBindings`; keyboard context gating (canvas/pointer-lock/touch ownership); editable-target and browser-shortcut filtering; key-repeat suppression.
- `TouchControls`: touch buttons emit semantic actions (`data-action-id`), independent of desktop bindings; multitouch move/look/fire preserved.
- Player/Camera/WeaponManager/Game routed through semantic actions.
- Bindings persisted inside the existing settings key; binding capture UI with conflict messages and **Restore Defaults**; control hints, manual, and prompts generated from bindings.
- Tests: 6 new input Node tests (21 total), 11 browser input checks; desktop 24/24, UI 15/15, mobile 45/45 regressions green; production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 2 — Independent level selection ✅

Commit: `0d80707` — `feat(missions): enable independent level selection`

- `src/data/missions.js`: stable mission IDs `silent-landing` and `broken-district`, card metadata, difficulty tuning (Story/Normal/Veteran → incoming damage, enemy spread, reserve scale).
- `src/core/SaveManager.js`: versioned progress store `shadow-strike.progress.v1` (v1) — per-mission completion, best time, difficulty, loadout/unlocks, evidence, checkpoints; strict schema validation; v0/versionless migration; corrupt/future saves backed up raw; storage-unavailable fallback; atomic 1 MB JSON import/export.
- `src/world/MissionManager.js`: token-guarded async load/unload, loading screen, failure recovery back to selection.
- `src/ui/MissionSelect.js`: both missions selectable from a fresh save (no lock), difficulty selector, records, evidence counts, progress import/export.
- `Game` lifecycle: `unloadMission`/`installMission` (enemies, player, level disposal incl. `InstancedMesh` buffers), difficulty tuning applied to reserves and enemy fire.
- `Level` made subclassable; minimal `BrokenDistrict` entrance foundation for lifecycle testing.
- Audio context now suspends in menus instead of leaving the harbor loop running.
- Tests: 11 new save tests (32 total), 10 mission lifecycle browser checks (independent starts/completions, 4 alternating swaps dispose old scenes, exit clears actors/audio, import round trip).

**Committed locally. Nothing was pushed.**

---

## Step 3 — Shared map and navigation framework ✅

Commit: `b96e38e` — `feat(navigation): add mission maps and objective guidance`

- `src/ui/MissionMap.js`: full mission map (M key / touch MAP) with player heading, objective, extraction, cover blocks, authored routes, discovered supply/evidence marks, area labels, and a legend that never reveals enemies; **Show Route Hint** draws collision-aware reachable paths; optional minimap and world objective marker with live distance.
- Opening the map pauses combat; closing resumes safely; Escape closes; markers/routes cleared on mission unload.
- Settings: `minimap` and `objectiveMarkers` toggles wired into the settings UI and sanitizer.
- Tests: 7 map browser checks; 32 Node tests; production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 4 — Level 2 environment foundation ✅

Commit: `cac7961` — `feat(level-2): build broken district environment`

- `BrokenDistrict` full layout: evacuation gate, two enterable residences, pharmacy, market with stalls/cover, records building, two command buildings, two rooftop routes with stair ramps, below-street utility bay (Y=−3) with two ramp entrances, debris, boundary walls, skyline, extraction landmark.
- `Collision`: explicit walkable-surface metadata (`walkSurfaceHeight`, `surfaceHeight`, `ceilingHeight`), holes, ramp interpolation; `floorHeight` level-aware and prevents airborne roof-snapping.
- `Player`: spawn-height support, grounded ramp/stair snapping (≤0.45 step), airborne branch with ceiling collision, fall recovery below −20; camera floor relative to player height (supports underground).
- `NavigationSystem`: rewritten — cached per-layer node grid, height-aware BFS (≤6500 nodes, ≤0.6 step edges), height-carrying paths, empty result when disconnected (no blind direct-walk fallback).
- `Enemy`: spawn-height support, `lastKnown` carries height, corpse-rig reset, height snapping in `moveToward`, no waypoint → no movement.
- Browser traversal verified: west stairs reach the rooftop, service ramp reaches Y=−3, start→extraction path found; a tunnel/building overlap found by testing was relocated beyond the wall.
- Tests: 3 new traversal tests (35 total); production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 5 — Level 2 objectives and story ✅

Commit: `46d21bd` — `feat(level-2): add connected story and mission objectives`

- `src/world/MissionFlow.js`: seven district stages (entrance → residential search → ambush → market crossing → utility tunnel → command post → extraction) with objectives, positions, radio/subtitle lines; per-mission extraction sequence linking to the next operation ("Underground Signal").
- Skippable **"Previously in Shadow Strike"** recap for fresh Level 2 starts (~30–45 s read), short field briefing otherwise; neither path fabricates Level 1 completion.
- Nine interactables: two contact points (either advances the search), three evidence/intel items persisted into the progress save, an alarm relay, three supply caches; flashlight (L) with spotlight; interaction prompts generated from bindings/touch mode.
- Safe checkpoints only (grounded, no recent damage, no alerted enemy within 13 m) with validated restore of player/weapons/enemies/flags/prop visibility; **Restart saved checkpoint** in the pause menu; "Restart mission" fully resets stage/flags.
- Fixed two real bugs found by the new checks: strict-mode assignment to getter-only mission properties, and a hybrid-device input bug where menu focus on a hidden button disabled physical keyboards after menu navigation (canvas focus restored in `lock()`).
- Tests: 14 story-flow browser checks (both entry paths, recap skip, all seven stage transitions, evidence idempotency, supply healing, quiet checkpoint, restore); 35/35 Node tests; production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 6 — Expanded weapons and ammunition ✅

Commit: `12bee85` — `feat(combat): expand weapons and ammunition systems`

- **Nine original weapons**: Kestrel AR-4, Vesper P-9, Hornet SM-7, Breacher SG-12 (8-pellet shotgun), Longbow DM-8 marksman, Vigil SR-50 sniper, Anvil LMG-30, Warden .40 sidearm, Talon CQC blade — full data contract (ammo type, headshot multiplier, falloff span/floor, moving vs aimed accuracy, movement penalty, sound radius), all behavioral.
- Per-kind procedural weapon models (barrel length, stock, sight, blade) and per-kind synthesized audio profiles.
- Melee: reach/cooldown, no ammunition; shotgun: pellet accumulation with steep falloff.
- **Typed ammunition** with per-weapon reserve limits; `resupply(ammoType, amount)` fills matching weapons only; Level 2 supply caches typed (rifle/shell/marksman); the blade is always carried as the emergency fallback.
- Loadout editor in mission selection (2 primary / 1 sidearm / 1 melee caps) driving in-mission equipment; Shift cycles the full equipped list once per press; dynamic HUD slot list; touch equip highlighting; checkpoints serialize all nine weapon states.
- Fixed a real firing bug the checks exposed: quick semi-auto taps between simulation frames are queued instead of lost.
- Tests: 5 new weapons Node tests (40 total); 28 weapon browser checks; 115 desktop-size checks chained (8 suites) + 54 at phone size; production build clean. Suite state isolation (`resetProgress`) and test-fixture correctness (aim-ray origin, resupply room math, loadout event ordering) fixed along the way.

**Committed locally. Nothing was pushed.**

---

## Step 7 — Level 2 enemy squads and encounters ✅

Commit: `a79adb0` — `feat(ai): add level-2 enemy squads and encounters`

- `src/data/enemies.js`: seven archetypes (rifle, assault, sniper, shield, operator, heavy, commander) with behavior fields — health, speed, damage, fire intervals, spread, range, vision, hearing, frontal block, armor/weak point, glint telegraph, command radius, grenade flags.
- `src/ai/EncounterManager.js`: authored-roster ownership — 30 stable IDs for Level 2 (12 rifle, 5 assault, 4 snipers, 3 shield, 3 operators, 2 heavies, 1 commander); staged activation by mission stage + trigger radius with a hard **≤10 fully-active budget** (dormant units are hidden records); `stageClear` per authored stage; squad communication with distance limits (commander radius 22 m, disabled relay → 10 m); grenade registry with a 2-active cap, 9 s per-unit cooldown, 1.1 s flight and radius blast; roster `snapshot()`/`restore()` by stable ID for checkpoints.
- `Enemy`: archetype-driven stats, vision/hearing scaling, zone-aware damage (heavy armor on body shots, ×1.6 headshot weakness; shield frontal block bypassed by headshots), telegraphed sniper scope-glint (effect + audio cue), limited grenades that flush hidden players (telegraph beep → arc → blast with camera shake), closer-range assault pressing.
- `BrokenDistrict` roster positioned per stage across all seven zones (entrance 2, residential 4, ambush 5, market 5, utility 4, command 8, extraction 2); Level 1 guards marked always-active (trigger 999) preserving coastal pacing.
- Game integration: active-roster `game.enemies`, roster-based HUD/kill accounting, difficulty-scaled archetype damage/spread, `grenadeBlast`, `InstancedMesh`-safe unload; fixed a tick crash when returning to mission selection (unguarded encounter fields).
- Real bugs fixed during testing: activation `unshift` reversed `game.enemies` order breaking detection fixtures; grenade cooldowns wiped on re-activation; stale dev-server transforms (server restarted).
- Tests: 7 new encounter Node tests (47 total); 22 browser encounter checks (roster totals, budget across traversal, stage-clear advancement, glint, cooldown/cap, blast damage, live shield block, relay semantics, roster restore); full chained regression 137 desktop checks + 71 phone-size; production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 8 — Graphics and atmosphere ✅

Commit: `6ca7e94` — `feat(graphics): polish broken district atmosphere`

- `Renderer.applyAtmosphere(config)`: per-mission sky, fog color/density, sun color/intensity/position/target, hemisphere level, and exposure — the harbor keeps its defaults; `BrokenDistrict` declares a dusk identity (warm low sun `#d9a86c`, warm haze `#43444c` at 0.0085 density, exposure 1.18) applied on mission install and re-applied by quality changes.
- District effects: two pulsing emergency beacons, two sweeping searchlights, three flickering interior lights (pharmacy/command/utility), 12 bounded smoke columns over the skyline, 24 drifting dust motes — all animated allocation-free and disabled on Low quality.
- Region ambience: `AudioManager.setAmbience(profile)` — harbor keeps steady rain; the district trades it for a low wind bed (implemented with a low-passed noise source). Chosen on deployment per mission.
- Disposal: all district lights/effects live in the level group and verify clean removal on unload; mission reload rebuilds the atmosphere.
- Tests: 11 atmosphere browser checks (fog/exposure identity, beacon pulse, beam sweep, flickers, smoke bounds, ambience profiles, light disposal, reload rebuild); full chained regression 148 desktop checks across 10 suites; production build clean.

**Committed locally. Nothing was pushed.**

---

## Step 9 — Full integration and regression fixes ✅

Commit: `6763744` — `fix(integration): stabilize level selection and level-2 gameplay`

- New `runRegressionIntegration` browser suite (12 checks): **reverse completion order** (Level 2 first, Level 1 still completes); simulated mission-load failure (host scene that throws) recovering to mission selection with a visible error message and no leftover actors/markers; **natural input-driven walk** — arrow keys only, following the drawn route waypoints from insertion to Gate 03, staying in bounds (validated the harbor route is capsule-clear, correcting the drawn route off a barrier corner); legacy v0 save migration to v1; corrupted save recovery with byte-exact backup; district vs harbor draw-call observation (~850 calls district, within budget).
- Full chained regression across **all eleven suites: 160 desktop-size checks** (regression 12, atmosphere 11, encounters 22, weapons 28, district 5, desktop 24, input 11, UI 15, story 14, mission 11, map 7) plus 71 checks at phone size — zero captured errors.
- Real bug fixed by the regression pass: the district atmosphere leaked into Level 1 when returning through the menu (`applyAtmosphere({})` skipped fog reset) — fog/sun/exposure defaults are now restored explicitly.
- Test-fixture corrections only (no game-code changes): roster-based kill loops replacing active-only loops, extraction teleport in the reverse-order path, walk waypoint alignment.

**Committed locally. Nothing was pushed.**

---

## Step 10 — Production validation and documentation ✅

Commit: this one — `docs(release): document level-2 local build and controls`

- README rewritten for v0.3.0: mission selection and both operations, revised controls table with remappable bindings and reserved bindings disclosure, mobile map/route controls, navigation system, enemy archetypes, save system, project structure, hosting/deployment notes (local-only push state called out), and an updated limitations list.
- VALIDATION.md gained the full Level 2 record: per-step commit/suite table, final totals, the eleven gameplay bugs found and fixed during development, and the environment-limitation statement.
- `package.json` version 0.2.0 → **0.3.0** (lockfile updated); build bar updated to match.
- Production verification (vite preview): clean startup, menu → mission selection → **Start Mission 1 and Start Mission 2 each reached `playing` through real UI clicks**, the on-demand `BrokenDistrict` chunk and all bundles returned **HTTP 200 from relative `/assets/` paths**, zero captured errors/warnings, and no CDN/localhost runtime URLs. Read-only production diagnostics prevent scripted gameplay injection by design.
- Final verification totals for the whole task: **47/47 Node tests** and **171 browser checks** chained across 11 suites (160 at 1280×720, 71 at phone size), all passing with zero console errors.

**Committed locally. Nothing was pushed.**

---

## Final status

- Twelve local commits on `feat/broken-district-local` (Steps 1–10 plus the freeze-diagnostics fix below).
- Both levels playable from mission selection in any order; nothing locked; nothing pushed.
- Outstanding: physical-device/foreground-browser playtesting (FPS, pointer lock, multitouch feel), Levels 3–5 campaign work, melee/flashlight implementations for their reserved bindings.

---

## Post-delivery fix — reported "freeze when starting a mission" — 2026-11-18

Commit: `6e774b4` — `fix(ui): mark the test harness clearly and auto-pause stalled render loops`

**Report:** the user saw a frozen screen (nothing moving) with sound continuing when starting either level.

**Investigation on the real page (not the harness):**
- Added a dev-only debug hook (`import.meta.env.DEV` gated) exposing the live game and a manual frame pump.
- Manual pump of 5 frames after mission start: state `playing`, elapsed advancing, pointer lock granted, 299 draw calls, zero errors.
- Long-play stress: 600 frames of combat with input, firing, damage, 6 active enemies, district atmosphere — zero errors.
- Frame-delivery measurement: requestAnimationFrame delivers ~32 fps in the foreground embedded pane.

**Root cause:** the user was playing on `tests/browser.html` — the automated test harness (I had pointed them there for running checks). That page replaces the browser's frame loop with a manual driver used by the test suites; without a suite actively pumping frames, nothing animates — while the audio engine, which starts independently with the mission, keeps playing. The symptom (frozen first gameplay frame + live sound) matches exactly, on both levels.

**Fixes:**
1. `tests/browser.html` now shows an unmissable banner: "AUTOMATED TEST HARNESS — the game does not animate on this page" with a link to the root URL.
2. Added a render-loop watchdog (production too): if the game is playing but no frame has been delivered for 2.5 s — background-tab throttling without a clean visibilitychange — the game auto-pauses with a toast explaining why, so returning to the tab shows a clean Resume screen instead of an apparently frozen frame.
3. Dev-only debug hook added to `main.js` (excluded from production builds) enabling real-page loop diagnostics.
4. Cleaned up 31 accumulated test tabs; left a single clean game tab at the root URL.

**Verification:** all 160 desktop-size checks still pass with the banner and watchdog (the watchdog is inert in the deterministic harness via a flag); manual pump and long-play probes remain clean; production build clean.


**Committed locally. Nothing was pushed.**

---

## Post-delivery fix — objective marker blocked the forward view — 2026-11-18

Commit: `e2d5ef4` — `fix(ui): move the objective marker out of the forward view`

**Report:** the "Pass the evacuation checkpoint" objective marker floated mid-screen, blocking the view ahead of the player.

**Fix:** the marker no longer projects into the middle of the view. It now sits in a fixed strip at the top of the screen (under the compass), shows a **direction arrow** (↑ ↖ ← ↙ ↓ ↘ → ↗ computed from the camera-to-objective bearing, with a behind-state edge clamp), and keeps the distance and route-hint text. Navigation value unchanged; the center view stays clear.

---

## Post-delivery feature — eliminated enemies visibly fall — 2026-11-18

Commit: `a61afb5` — `feat(ai): topple eliminated enemies and fix(ui): reposition the objective marker`

**Report:** eliminated enemies gave no clear "down" feedback.

**Fix (shared `Enemy` class — applies to Level 1, Level 2, and all future rosters):**
- Death now plays a 0.45 s accelerating **backward topple** away from the enemy's facing, settling nearly flat (rotation.x 1.45) with limbs going slack and splayed, resting just at ground level instead of sinking.
- The encounter manager keeps a fallen unit in simulation until the fall settles (0.6 s) so the topple is never frozen mid-animation by the active-enemy budget; the corpse then remains visible as a clear down-state.
- Checkpoint-restore corpses show the same settled fall pose.
- Restart/reset clears the pose (verified).

**Verification:** live probe — a stationary guard shot 12 times fell and settled (rotation 1.45, legs 0.35, y −0.04, corpse visible); screenshot confirms the fallen body readable in the road; new Node fall-pose test plus a browser check in the desktop suite; full chained regression re-run clean.

**Committed locally. Nothing was pushed.**

---

# Level 3 — The Underground Signal

## Level 3 Step 0 — Baseline inspection and execution ✅

**Branch:** `feat/underground-signal-local` (local only). **HEAD:** `e3d77bb` (v0.3.0 lockfile version sync). No Level 3 source edits yet.

- Parent repo contains unrelated changes: modified `Boipoka-Store`, untracked `Test_vyceai/`, `health_check_providers.py`, `probes.py`, `probes2.py`, `verify_providers_connectivity.py`; excluded from commits. Approval-harness plan file at `.zcode/plans/` has staged and unstaged edits and is excluded.
- Ran `npm test`: **48/48 passed**. `npm run build`: succeeded.
- Root page and production preview both return HTTP 200. Production JS/CSS/Three.js/BrokenDistrict chunks all return HTTP 200 from relative `/assets` paths.
- Played Silent Landing via mission selection and briefing: reached `playing`, health 100 at entry, six guards, 0 browser errors/warnings.
- Played Broken District from direct selection with recap skipped: reached `playing`, health 100 at entry, 30-unit authored roster, one near unit active at entry, 0 errors/warnings. An idle smoke test later reached defeat while the simulation continued; this was not a loading freeze.
- The only prior test page confusion is resolved: playable game is the root URL (`http://127.0.0.1:5190/` during local validation); `tests/browser.html` is a visibly labeled deterministic test harness and is not playable on its own.
- No Level 3 files changed, no commits, no remote operations during this Step 0.

**Baseline healthy; proceeding to Level 3 Step 1. Nothing was pushed.**

## Level 3 Step 1 — Register independent mission access

- Registered The Underground Signal as a selectable C-9 entrance preview, with a dedicated loader, skippable recap on fresh progress, and an exit that does not award campaign completion.
- Migrated progress to schema v2 under the existing storage key. Earlier mission records, checkpoints, ammunition, evidence, unlocks, and settings are retained. Migration backs up the original bytes before writing and validates old checkpoints through the same codec.
- Verified `npm test` (54 passing), production build, 15 mission browser checks, and the production preview’s mission selection, recap skip, clean entry, and HTTP 200 for the new chunk. No captured errors or warnings in the production entry check.
- This is the entrance only. The train opening and post-crash gameplay are separate steps.

Commit: `32292bb` — `feat(missions): register independently playable level 3`

**Committed locally. Nothing was pushed.**

## Level 3 Step 2 — The Last Train ✅

**Implemented:** Metro street in rain, evacuation notices and graffiti, stairway/station, Vale passenger manifest, boarding and moving train, silhouette, emergency braking/roll, and shared post-crash handoff. Optional standalone recap is 38 seconds; previous Level 2 completion uses the short briefing. Reduced motion holds each camera shot and substitutes a static crash reveal.

**Files:** `src/world/MissionSequence.js`, `UndergroundFlow.js`, `UndergroundSignal.js`, mission/Game/UI wiring, sequence-owned audio handles, and opening/sequence browser and Node tests.

**Review fixes:** cinematic Escape/blur/visibility pause, cue cleanup on skip/restart/disposal, pending audio-start pause handling, wreck wall/roof collision with passable openings, and render-loop watchdog coverage for cinematics. Fixed mobile-test interference from the harness warning and pending desktop pointer lock.

**Tests/result:** 57/57 Node tests; production build succeeded; all 228 sequential browser checks at 390×844 passed (18 opening + 161 other desktop/state checks + 49 touch checks), zero captured browser JavaScript errors. Earlier desktop core checks also passed. Production root UI: mission selection → Level 3 briefing → opening → Skip → Continue handoff verified.

**Limitations:** The embedded browser stalls native animation frames, so natural cinematic timing, physical touch/pointer lock, visual acceptance and FPS remain manual-device checks; automated frame stepping is not an FPS result. Dialogue uses readable speaker subtitles and original procedural effects, not recorded voice acting. Later gameplay remains staged work.

**Commit:** this step — `feat(level-3): add metro opening and derailment`.

**Remote:** none. **Next:** Step 3 — derailment survival.

**Committed locally. Nothing was pushed.**

## Level 3 Step 3 — The Derailment ✅

**Implemented/files:** `UndergroundSurvival.js` defines stable objectives, items, hazard bounds, and idempotent transitions. `UndergroundSignal.js` adds the damaged carriage escape hatch and crouch beam, traction strip/breaker with a safe side walkway, injured soldier, security shutter event, recovery case and field dressing. `UndergroundFlow.js` owns pistol/blade start (8 + 16 pistol rounds), flashlight, bandage and damaged radio, two staged security units, one-time recovery (AR-4 with 24 + 45 rounds), equipment serialization and safe checkpoint restoration. `Game.js` resets the flow before repopulating encounters so later-stage units cannot activate during restart.

**Tests/result:** 61/61 Node tests; production build succeeded; 240/240 sequential browser checks at 390×844, including 12 new survival checks covering hatch/crouch clearance, live/safe power, one-shot events and supplies, primary recovery, full checkpoint restore, and restart; zero captured JavaScript errors.

**Limitations:** The security event uses authored shutter/light/dialogue cues; characters remain procedural. Platform Zero and later mission sections are the next steps. Real-device feel and visual acceptance remain unmeasured in this embedded browser.

**Commit:** `81c6c6d` — `feat(level-3): implement derailment survival section`. **Remote:** none. **Next:** Step 4 — Platform Zero.

**Committed locally. Nothing was pushed.**

## Level 3 Step 4 — Platform Zero ✅

**Implemented/files:** `PlatformZero.js` authors medical-transfer/decontamination spaces, eight stable patrol units (including operator and elevated sniper), enclosed crouch ventilation, main hall, and a maintenance deck with two ramps. `UndergroundFlow.js` connects the crash recovery to the hall, camera shutdown and eight-second local tags, lighting/visibility control, operator-linked spotting drone, persistent research recording, and secured exit. Shared encounter hooks respect the mission budget, section, elevation and local visibility; earlier missions retain their defaults. Door collision follows its saved state.

**Tests/result:** 63/63 Node tests and production build passed. Full regression: 254/254 browser checks at 390×844, followed by 15/15 Platform Zero checks after adding normal console-proximity verification. All three route segments reach the exit, the ventilation wall blocks sight, and the post-encounter checkpoint restores evidence/controls/door. Zero captured JavaScript errors. Repaired an older atmosphere fixture to sample a full beacon cycle rather than two phase-dependent instants.

**Limitations:** Checks use deterministic simulation; no measured physical-device pacing, visual acceptance, or FPS. The drone is an operator-owned spotting device rather than a separate damageable combatant. Later tunnel continuation is Step 6.

**Commit:** `1f9a5a5` — `feat(level-3): add platform zero encounter`. **Remote:** none. **Next:** Step 5 — underground map.

**Committed locally. Nothing was pushed.**

## Level 3 Step 5 — Underground Map ✅

**Implemented/files:** `UndergroundNavigation.js` provides floor names, local area discovery, elevation connectors and map-board signs. `MissionMap.js` scopes underground geometry, routes, discoveries, doors and hazards to known/current-floor content; shows the floor in the map header; and retains no enemy-position layer. `UndergroundFlow.js` exposes live hatch/decontamination/power state and rebuilds shared player-route/enemy navigation after access changes and checkpoint restore. Physical ventilation, maintenance and main-hall signs remain available with digital guidance off.

**Tests/result:** 65/65 Node tests; production build passed; 262/262 sequential browser checks at 390×844 (7 new map checks), zero captured JavaScript errors. Tested unseen/other-floor suppression, deck connectors, navigation rebuild, map floor header, both guidance toggles off, and signed-route collision traversal.

**Limitations:** Discovery is coarse authored-area discovery rather than a per-pixel fog-of-war system; the active objective remains mission intelligence. Layout/physical-device visual acceptance and FPS remain outstanding.

**Commit:** `eaa60f0` — `feat(navigation): add level-3 underground mission map`. **Remote:** none. **Next:** Step 6 — Echo Tunnels.

**Committed locally. Nothing was pushed.**

## Level 3 Step 6 — The Echo Tunnels ✅

**Implemented/files:** `EchoTunnels.js` authors the descending connector, flooded floor, signed Blue Door and maintenance lanes, cycling gas with a clear walkway, two bounded ambush units, supplies, transfer ledger, suppressed Hornet reward and common shelter junction. `UndergroundFlow.js` persists exclusive route commitment outside checkpoints, merges committed choices after restore, and preserves single-use rewards. `WeaponManager.js` applies the suppressed reward’s quieter report and seven-metre hearing radius. Encounter budget enforcement now follows the four-unit tunnel cap on both activation and update.

**Tests/result:** 68/68 Node tests; production build passed; all 273 sequential browser checks at 390×844 passed, zero captured errors. Eleven Echo checks cover both routes, gear-free gas bypass, exclusivity, rewards and checkpoint restore. Initial full-chain tool timeout was inconclusive; reran with persisted per-suite results and confirmed completion. Corrected route-fixture endpoint tolerance and included the Blue Door lateral junction handoff.

**Limitations:** Branch lengths and the 25–35 minute mission duration remain design targets, not measured playtime. Interference is subtitle/audio narrative rather than obscuring the navigation or flashing the screen. Visual/physical-device acceptance remains outstanding.

**Commit:** `7230b2e` — `feat(level-3): implement echo tunnels and route choice`. **Remote:** none. **Next:** Step 7 — survivors.

**Committed locally. Nothing was pushed.**

## Level 3 Step 7 — The Survivors ✅

**Implemented/files:** `SurvivorShelter.js` adds Voss, Tomas and Nia, shelter geometry, stable choices and guarded primary handoff. `MissionDecision.js` supplies cancelable two-step confirmation. Flow saves confirmed surface/continue/handoff choices immediately outside checkpoints, preserves the pistol/blade, removes the selected primary once, restores outcomes and changes later dialogue. Surface survivors leave the shelter.

**Tests/result:** 70/70 Node tests, production build and 292/292 sequential phone-size browser checks passed, including 19 survivor checks for all three branches, cancellation, confirmation, immediate save, checkpoint replay and repeated handoff. Zero captured JavaScript errors.

**Limitations:** Surface escape is represented by route instructions, saved outcome and departure; no escort mission. Characters are procedural. Physical-device and visual acceptance remain unverified.

**Commit:** `18d3dfe` — `feat(story): add level-3 survivors and branching choice`. **Remote:** none. **Next:** Step 8 — gear and hazards.

**Committed locally. Nothing was pushed.**

## Level 3 Step 8 — Gear and Hazards ✅

**Implemented/files:** `TacticalGear.js` defines finite thermal/sensor scans, EMP, jammer, stun, flare and optional service charge, target checks, capacities, cooldowns and checkpoint tokens. Shelter supplies add the optional kit/mask and battery replacement. Flashlight drains to a usable dim emergency light. G and touch GEAR open a confirmed equipment menu. Jammer limits communications, EMP suppresses the nearby spotting drone, stun freezes eligible targets, flare provides local light and service charge opens an optional supply. Shared bindings and enemy reset include the new actions/stun state.

**Tests/result:** 72/72 Node tests; production build; 300/300 sequential phone-size browser checks, including eight gear checks, all passed with zero captured errors. Covered emergency light, invalid target non-consumption, cooldown, one-time optional access, timed effects, battery/charge/cooldown restore and menu availability.

**Limitations:** Thermal/sensor scans provide bounded contact readouts and existing local tags, not a full-screen thermal shader. Active timed effects end on checkpoint reload; spent charges and remaining cooldown persist. Optional kit is not needed for authored routes. Visual and physical-device acceptance remain outstanding.

**Commit:** `b1e96a3` — `feat(equipment): add underground tactical gear and hazards`. **Remote:** none. **Next:** Step 9 — Signal Chamber.

**Committed locally. Nothing was pushed.**

## Level 3 Step 9 — Signal Chamber ✅

**Implemented/files:** `SignalChamber.js` builds relay rings, observation bays, research terminals, five optional unverified memory fragments and the restricted VALE recording. Flow gates relay access on that recording, persists records idempotently and keeps Vale’s identity unresolved. Settings/UI/CSS add bounded subtitle scaling; Low uses one relay ring.

**Tests/result:** 74/74 Node tests; production build; 306/306 sequential phone-size browser checks passed with zero captured errors, including six chamber checks covering terminal gating, evidence uniqueness, identity wording, silent/Low settings and teardown.

**Limitations:** Research presentation is procedural geometry and subtitles; no recorded voice track. Visual acceptance and physical-device performance remain outstanding.

**Commit:** `8ce64ea` — `feat(level-3): build helios signal chamber`. **Remote:** none. **Next:** Step 10 — containment breach.

**Committed locally. Nothing was pushed.**

## Level 3 Step 10 — Containment Breach ✅

**Implemented/files:** `ContainmentBreach.js` adds four security units, three separately tracked conditioned subjects, independent Cooling/Amplifier/Security nodes, vent hazard, turret and exit gate. Flow supports non-lethal stun, amplifier release and separately counted lethal outcomes, persists subject outcomes in checkpoints and limits patrol simulation to seven plus three subjects. Redirected turret selects only containment security units, never subjects. Weapon hit testing includes subjects without adding them to patrol kills.

**Tests/result:** 75/75 Node tests; production build; 325/325 sequential phone-size browser checks passed, zero captured errors. Nineteen containment checks exercise all six node orders, idempotency, distinct subject outcomes, turret eligibility and safe restore.

**Limitations:** Deterministic acceptance is not a physical-device pacing or visual assessment. The turret uses a bounded two-second firing cycle. Subject rendering is procedural, with shared fall presentation.

**Commit:** `bf9dfd9` — `feat(level-3): add containment breach encounter`. **Remote:** none. **Next:** Step 11 — False Maya.

**Committed locally. Nothing was pushed.**

## Level 3 Step 11 — False Maya ✅

**Implemented/files:** `FalseMaya.js` authors the glass observation chamber and translucent, explicitly labeled synthetic projection. Four beats cover the biometric failure, Vale identity projection, false death claim and live Maya interruption. Flow reuses cinematic pause/skip/Continue and records identical critical flags without moving Vale back to the crash site.

**Tests/result:** 76/76 Node tests; production build; 332/332 sequential phone-size browser checks passed, including seven revelation checks and one Node convergence test. Zero captured errors.

**Limitations:** The projection’s change is stylized scale/color/material rather than a photoreal facial morph. Dialogue remains subtitled. Visual acceptance and physical-device timing remain outstanding.

**Commit:** `a5b7d75` — `feat(story): add false maya revelation`. **Remote:** none. **Next:** Step 12 — Warden Kade.

**Committed locally. Nothing was pushed.**

## Level 3 Step 12 — Warden Kade ✅

**Implemented/files:** `WardenKade.js` provides Tactical Duel, Signal Distortion and Armor Breakdown, phase-gated damage, marked environmental counters, sound/muzzle warnings, two harmless decoys and one drone. Flow restricts checkpoints to pre/post-fight, resets arena state, records shutdown and an incomplete memory line. Environmental counters can finish every phase without ammunition or optional gear.

**Tests/result:** 78/78 Node tests; production build; 345/345 sequential phone-size browser checks passed, zero captured errors. Thirteen Kade checks cover all difficulties, arena entry, environmental victory and pre/post-fight restore; Node tests reject phase skipping.

**Limitations:** Boss attacks use a bounded telegraphed line-of-sight cycle; the drone and decoys are stylized supporting visuals. Environmental counter checks reset cooldown directly to isolate progression; sustained natural combat balance and physical-device feel remain unmeasured.

**Commit:** `7fae493` — `feat(boss): add warden kade tactical encounter`. **Remote:** none. **Next:** Step 13 — final relay.

**Committed locally. Nothing was pushed.**

## Level 3 Step 13 — Final Relay ✅

**Implemented/files:** `FinalRelay.js` builds the final console and defines confirmed Destroy / Copy and Disable / Redirect outcomes plus explicit Iron Harbor carryover flags. Flow saves the canonical choice immediately, applies the matching core state, awards the relay reward once, and retains the outcome across replay and old-checkpoint restore.

**Tests/result:** 79/79 Node tests; production build; 355/355 sequential phone-size browser checks passed, zero captured errors. Ten relay checks cover all outcomes, confirmation, immediate carryover, old-checkpoint replay, immutable choice and no duplicate score reward.

**Limitations:** Iron Harbor gameplay is intentionally outside scope; only its carryover state is prepared. Visual acceptance and physical-device pacing remain unverified.

**Commit:** `1fecbda` — `feat(story): add level-3 relay decision`. **Remote:** none. **Next:** Step 14 — ending and report.

**Committed locally. Nothing was pushed.**

## Level 3 Step 14 — Ending and Report ✅

**Implemented/files:** `UndergroundEnding.js` adds the elevator sequence, live Maya dialogue, Iron Harbor reveal and explicit Level 4 teaser. Flow uses normal/skip convergence, completes only Level 3 and renders time, difficulty, score, evidence, memories, survivors, subject outcomes, relay and optional objectives in the results screen. Best score and optional objectives persist; selection still contains three missions.

**Tests/result:** 80/80 Node tests; production build; 364/364 sequential phone-size browser checks passed with zero captured errors. Nine ending checks cover normal/skip completion, independent records, report fields and clean selection return. Corrected a syntax error in the new Node report fixture before the successful run.

**Limitations:** The Iron Harbor reveal is authored dialogue/title treatment, not a playable Level 4. Elevator camera is static and reduced-motion safe. Visual acceptance, physical-device pacing and FPS remain outstanding.

**Commit:** `3818300` — `feat(level-3): add ending and mission results`. **Remote:** none. **Next:** Step 15 — polish/accessibility.

**Committed locally. Nothing was pushed.**

## Level 3 Step 15 — Graphics, Audio and Accessibility ✅

**Implemented/files:** `UndergroundAtmosphere.js` adds 18 bounded steam planes, nine proximity-limited emergency lights and wet-surface approximations. Low disables steam/wet approximations; reduced motion holds steam and relay rings. Added darkness-visibility and camera-shake controls, underground ambience, local procedural tones and transient-audio cleanup on unload. Gear/flashlight appear in remapping and manual labels.

**Tests/result:** 80/80 Node tests; production build; 370/370 sequential phone-size browser checks passed, zero captured errors. Six polish checks cover Low, visibility/subtitle preferences, underground audio, bounded scene-child counts across five restarts and scene teardown.

**Limitations:** Scene counts are allocation checks, not an FPS or GPU-memory benchmark. Physical-device visual acceptance, natural frame timing and 60 FPS Medium / 30 FPS Low targets remain unverified. Wet surfaces are approximations, not real-time reflections. No recorded dialogue or full spatial-audio mix.

**Commit:** `ad64110` — `feat(graphics): polish underground signal atmosphere`. **Remote:** none. **Next:** Step 16 — integration regression.

**Committed locally. Nothing was pushed.**

## Level 3 Step 16 — Integration Regression ✅

**Implemented/files:** Fixed shared `EncounterManager.restore` to rebuild snapshot-owned active lists, enforce the mission budget, update `game.enemies`, synchronize stage and clear transient grenades/stun/path state. Added a regression for restore independence. Browser harness now includes a 37-interactable collision/proximity probe and a 36-check fresh mission progression path using real proximity targeting/input without stage/quest-flag injection.

**Tests/result:** 81/81 Node tests; production build; 406/406 chained checks at 390×844 and 351/351 desktop checks at 1280×720 passed, zero captured errors. All 37 interactables have a valid clear proximity position. The fresh path reaches the report through every required section. All prior branch/order/difficulty/replay tests remain green. Bounded independent review verified the roster issue and no other material blocker in its scope.

**Limits of coverage:** Fresh-path fixture teleports between valid approach positions, eliminates patrol encounters, skips cinematics and resets boss-panel cooldowns to isolate progression. It is not a continuous human playthrough or combat-balance measurement. Routes have separate movement/collision checks. Physical multitouch, native pointer lock, visual acceptance, subjective pacing and hardware FPS remain outstanding.

**Commit:** `6c7d26c` — `fix(integration): stabilize level-3 mission flow`. **Remote:** none. **Next:** Step 17 — production and documentation.

**Committed locally. Nothing was pushed.**

## Level 3 Step 17 — Production and Documentation

**Implemented/files:** Updated README and VALIDATION with three-operation scope, controls, schema v2 migration, persistent choices, optional gear, static hosting, exact coverage and known limits. Updated mission card/briefing/evidence total, fixed-survival loadout explanation, field manual and v0.4.0 package/lockfile/build label. Final sanity check enabled the previously hidden touch LIGHT button for flashlight missions.

**Install/build:** Offline locked install succeeded after stopping verified game Vite/preview processes holding Windows esbuild binary locks; no privilege/policy changes. Node tests and production build passed after reinstall. Dev and preview restarted on 5191/5192.

**Production:** Root and nested-path index/all five asset bundles HTTP 200; no remote runtime imports or production debug hook. Final root menu shows three correct cards; Level 1/2 production UI entry reached playing with health 100, zero errors/warnings. Level 3 briefing/opening entry and stall watchdog verified; native frames remain suppressed by this embedded browser.

**Limits:** No human continuous playthrough, physical-phone/pointer-lock acceptance, visual acceptance, sustained FPS or first-play duration measurement. Targets remain labeled. No remote operation.

**Final checks:** 81/81 Node tests and production build passed after the LIGHT fix. Additional release UI/touch/mission checks: 81/81, zero captured errors, LIGHT visible. Earlier complete integration remains 406/406 phone and 351/351 desktop. Root and nested asset requests were verified HTTP 200. Manual acceptance limits above remain open.

**Commit:** this step — `docs(release): document level-3 local build`.

**Result:** v0.4.0 local implementation and automated verification delivered. Unrelated parent changes and the pre-existing staged/unstaged approval-plan changes remain untouched. Dev/production roots run on 5191/5192. No remote operation.

**Committed locally. Nothing was pushed.**

# Arsenal and Connected Campaign Update

## Step 0 — Baseline ✅

Approved scope: three additional firearms, more carried ammunition and visible field supplies, then numbered Replay/Proceed actions with direct next-level entry. Baseline on `feat/underground-signal-local` at `0c9a655`: 81/81 Node tests and production build passed. Existing staged/unstaged approval-plan changes and unrelated parent projects are excluded. No remote operations. Proceeding autonomously through the approved three implementation commits.

## Step 1 — Expanded Arsenal and Field Supplies ✅

Added Atlas BC-6 burst carbine, Cyclone AS-8 automatic shotgun and Rapier MP-12 machine pistol, preserving the original nine registry positions. Added distinct procedural model/audio profiles; increased ordinary starting reserves approximately 50%, with capacities that also accommodate Story reserves. Level 3 starts with 12/48 pistol ammunition and recovers the rifle with 30/120. Ten visible ammunition caches across all missions refill matching carried weapons; full caches remain available. Three underground gun pickups enforce two primary/one sidearm slots, preserve survivor commitments and restore actual carried IDs/pickup state through existing checkpoint flags. Old checkpoints remain readable.

Files: weapon data/model/audio/manager, MissionFlow, UndergroundFlow, SurvivorShelter, new FieldSupplies and tests.

Verification: 85/85 Node tests; build passed; 181/181 focused sequential browser checks, zero captured errors. New supply suite 14/14 and expanded weapon suite 34/34. Corrected the new fixture’s missing mission ID before the successful run. Tests use deterministic frames; subjective combat balance and physical-device feel remain manual checks.

Commit: `6bbe901` — `feat(combat): expand arsenal and field ammunition`. Remote: none. Next: connected result actions.

**Committed locally. Nothing was pushed.**

## Step 2 — Connected Level Results ✅

Successful results now show Replay Level N and Proceed to Level N+1 with mission names, derived from the numbered registry. Proceed preserves difficulty and the next mission’s saved loadout, loads immediately without mission selection/briefing confirmation and starts Level 3’s authored opening without a repeated recap. Repeated clicks are guarded by loading state. Defeat offers Retry Level N only. Level 3 retains its custom report and explains that Level 4 — Siege of Iron Harbor is unavailable. Focus skips hidden result actions.

Files: Game, missions registry, UIManager, mission-progression Node tests and browser integration.

Verification: 88/88 Node tests and build passed; 13/13 progression browser checks at both 1280×720 and 390×844, no captured errors. Covered replay, direct transitions, saved loadout/difficulty, prior records, repeat click, defeat, terminal Level 3 and simulated loading failure recovery.

Commit: `86b925e` — `feat(missions): connect numbered replay and next-level actions`. Remote: none. Next: final regression and release documentation.

**Committed locally. Nothing was pushed.**

## Step 3 — Regression and Local Release ✅

Updated README and VALIDATION for the three firearms, increased reserves, cache/recovery rules and connected result actions. Package/lockfile/build label now v0.4.1; dependencies and save schema unchanged. Added explicit new-firearm firing/reload conservation coverage. A cold-load browser run exposed a fixture’s fixed 100 ms load assumption; replaced it with bounded loading-state waits and reran successfully.

Verification: 89/89 Node tests; production build passed; 446/446 sequential phone browser checks at 390×844 and 395/395 desktop checks at 1280×720 passed, zero captured errors. Completion UI snapshot shows numbered Replay/Proceed; production root starts v0.4.1 with no errors/warnings. Root/all production JS/CSS requests HTTP 200. Existing manual acceptance limits remain: deterministic tests do not measure continuous human pacing, physical controls, subjective balance or hardware FPS.

Commits in order: `6bbe901` arsenal/supplies; `86b925e` connected progression; this release documentation commit. Branch remains `feat/underground-signal-local`; pre-existing plan edits and unrelated parent projects excluded. Playable local root: `http://127.0.0.1:5192/`.

Commit: this step — `docs(release): validate arsenal and connected progression`. Remote: none. All approved steps completed.

**Committed locally. Nothing was pushed.**
