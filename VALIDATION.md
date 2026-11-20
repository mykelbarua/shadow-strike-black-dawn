# Validation record

## Arsenal and connected progression — v0.4.1 — 2026-11-20

Scope: approved three-step update adding Atlas BC-6, Cyclone AS-8, Rapier MP-12, larger reserves, ten visible field caches and numbered Replay/Proceed results. No remote operations.

- Baseline: 81/81 Node tests and build passed. Arsenal commit `6bbe901`: 85/85 Node tests, build and 181 focused browser checks passed. Progression commit `86b925e`: 88/88 Node tests/build and 13/13 progression checks at both desktop and phone sizes passed.
- Final Node suite: **89/89** passed, including new-weapon firing/reload conservation, original registry compatibility, equipped-only ammo distribution, capacity/single-use rules, carried gun restoration, survivor handoff protection, numbered mission lookup and duplicate transition rejection.
- Final phone regression: **446/446 checks** across 29 sequential suites at 390×844, zero captured errors. This includes 14 supply checks, 34 weapon checks, 13 connected progression checks and 51 touch checks, plus previous mission/branch/boss/save/input coverage.
- Final desktop regression: **395/395 checks** across 28 sequential suites at 1280×720, zero captured errors; excludes the 51 touch checks in the phone run.
- Full-cache checks leave supplies available; successful supply collection refills carried guns only. All three field gun approaches are selected by proximity, equip with ammunition and restore without duplicating pickups. Existing save schemas are unchanged.
- Completion checks cover Replay Level 1, direct Level 1→2 and Level 2→3, retained difficulty and destination loadout, prior completions, duplicate clicks, numbered defeat retry, terminal Level 3, custom report retention and simulated load failure cleanup.
- One initial cold-load full-chain run failed because its fixture assumed loading finished within 100 ms and called finish while encounters were unloaded. Replaced the fixture delay with bounded loading-state waits; the complete rerun passed. No gameplay code change was needed for that test timing issue.
- Completion-screen snapshot shows the numbered Replay/Proceed controls. Production root starts v0.4.1 in menu state with no captured errors/warnings. Production v0.4.1 build passed; root, CSS and all four JS bundles returned HTTP 200 at the local preview. Dependency versions unchanged. Physical-device feel, natural combat balance, FPS and visual acceptance are not established by the deterministic harness.


## Level 3 local build — v0.4.0 — 2026-11-20

Branch: `feat/underground-signal-local`. No Level 3 push, pull or deployment was performed. Existing approval-plan changes and unrelated parent projects remain excluded.

### Automated acceptance

- **81/81 Node tests** pass after cached dependency reinstall and final build.
- **406/406 browser checks at 390×844** pass sequentially over the real game classes with the deterministic frame driver.
- **351/351 desktop checks at 1280×720** pass (desktop chain excludes the six polish and 49 touch checks included in the phone run).
- **37/37 interactables** have a collision-free valid approach position selected by normal proximity targeting.
- The **36-check fresh interaction chain** reaches the report without setting stages or quest flags directly. It uses actual prompts and semantic interaction input. The fixture teleports between approach positions, eliminates patrols, skips cinematics and resets Kade-panel cooldowns; it is progression coverage, not a continuous human playthrough or combat-balance test.
- Both recap paths, normal/skip openings and revelations, crash recovery, all three Platform Zero route segments, both Echo routes, all survivor choices/cancellation/handoff, gear limits, five memories, all six containment-node orders, subject outcomes, all three boss difficulties, canonical relay decisions and report/selection return are covered.
- Earlier mission completion, mission switching, save migration/import rejection, remapped input, touch, pause and settings suites remain green. No captured JavaScript errors in the final chains.

### Production and install

- `npm ci --offline --ignore-scripts --no-audit --no-fund` succeeded from local cache (15 packages). Initial attempts hit Windows EPERM because the recovered Vite/preview processes held `esbuild.exe`; stopped verified game server trees, then installation succeeded. No privilege or policy changes.
- `npm test` and `npm run build` succeeded after reinstall. Version in package/lockfile/build bar is 0.4.0; dependency versions unchanged.
- Final production root and nested `/shadow-strike/` asset checks: index, CSS, main JS, Three.js, BrokenDistrict and UndergroundSignal chunks all HTTP 200. Build scan found no remote runtime module imports and no production `shadowStrikeDebug` hook.
- Final production UI loads three selection cards and updated Level 3 briefing. Levels 1–2 entered `playing`, health 100, zero captured errors/warnings. Level 3 opening entry and render-stall auto-pause were verified; earlier build skip/Continue handoff was verified separately.
- Final release UI/touch/mission sanity run: 81/81 checks passed after enabling the previously hidden touch LIGHT button. No captured errors. Node tests/build reran successfully after this fix.
- Root play URL during final verification: `http://127.0.0.1:5192/`. Development URL: `http://127.0.0.1:5191/`. `/tests/browser.html` is an automated harness, not a playable entry.

### Defects fixed during recovery/integration

Cinematic focus/Escape pause; owned audio-cue cleanup; audio-start pause race; wreck collision; authored braking/roll transition; mobile harness banner/pointer-lock test isolation; restart stage/encounter ordering; full-cycle beacon fixture; dynamic route rebuilds; persistent handoff/relay reward protection; checkpoint active-roster rebuilding and transient combat cleanup. Bounded independent review identified the roster restore defect; fixed with a Node regression.

### Ordered local implementation commits

| Step | Commit | Scope |
| --- | --- | --- |
| 0 | — | Healthy baseline, no empty commit |
| 1 | `32292bb` | Independent mission registration and save v2 |
| 2 | `9950726` | Metro opening and derailment |
| 3 | `81c6c6d` | Derailment survival |
| 4 | `1f9a5a5` | Platform Zero |
| 5 | `eaa60f0` | Underground map |
| 6 | `7230b2e` | Echo Tunnels and route choice |
| 7 | `18d3dfe` | Survivors and choice |
| 8 | `b1e96a3` | Gear and hazards |
| 9 | `8ce64ea` | Signal Chamber |
| 10 | `bf9dfd9` | Containment breach |
| 11 | `a5b7d75` | False Maya |
| 12 | `7fae493` | Warden Kade |
| 13 | `1fecbda` | Canonical relay choice |
| 14 | `3818300` | Ending and results |
| 15 | `ad64110` | Atmosphere/accessibility |
| 16 | `6c7d26c` | Integration restore fix and path coverage |
| 17 | this release commit | Production validation and documentation |

### Remaining acceptance limits

The embedded browser repeatedly stalls native animation frames; watchdog pause is expected and standard automation clicks may time out. Page-side button activation and deterministic tests work, but do not establish sustained FPS, native pointer-lock feel, physical multitouch, visual acceptance, subjective audio quality, natural combat balance, or measured first-play duration. **60 FPS Medium / 30 FPS Low / 25–35 minute Level 3 remain targets.** No claim of a complete human playtest is made.

Presentation remains stylized procedural art and subtitles rather than recorded voice acting. Thermal/sensor use contact readouts/local tags; wet surfaces are approximations; surface survivors depart without an escort mission; False Maya uses material/scale changes; the ending is a title/dialogue reveal. Active timed gear effects end on reload while charges and cooldown persist. Level 4 gameplay is outside scope.

---

## Level 2 development record — 2026-11-18

Scope: Levels 1–2 as delivered by the ten-step Broken District plan. Per-step procedure: [process.md](process.md).

### Step results (local commits on `feat/broken-district-local`)

| Step | Commit | Suite evidence |
| --- | --- | --- |
| 0 Baseline | — (no commit) | 15 Node tests, 24/24 desktop, 15/15 UI, 43/43 mobile, clean build |
| 1 Controls | `8cb5b26` | 21 Node tests; 11 input checks; desktop/UI/mobile regressions |
| 2 Missions | `0d80707` | 32 Node tests; 10 mission-lifecycle checks |
| 3 Navigation | `b96e38e` | 32 Node tests; 7 map checks |
| 4 District | `cac7961` | 35 Node tests; 5 traversal checks |
| 5 Story | `46d21bd` | 35 Node tests; 14 story-flow checks |
| 6 Weapons | `12bee85` | 40 Node tests; 28 weapon checks |
| 7 Encounters | `a79adb0` | 47 Node tests; 22 encounter checks |
| 8 Atmosphere | `6ca7e94` | 47 Node tests; 11 atmosphere checks |
| 9 Integration | `6763744` | 47 Node tests; 12 regression checks; 160-check chained run |
| 10 Release | this commit | production build + preview verification below |

### Final totals

- **47/47 Node tests** (collision/traversal, weapons, enemies/encounters, saves/migration, input bindings, joystick math).
- **171 browser integration checks chained** across 11 suites on a single page load (regression 12, atmosphere 11, encounters 22, weapons 28, district 5, desktop 24, input 11, UI 15, story 14, mission 11, map 7), plus 71 at phone size (mobile 49, encounters 22) — zero captured errors/warnings.
- Production build clean; both missions verified in the production preview with all assets HTTP 200 from relative paths and no CDN/localhost runtime URLs (see below).

### Bugs found and fixed during Level 2 development

1. Strict-mode assignment to getter-only mission properties (would crash on reset).
2. Hybrid-device input death: menu focus on a hidden button blocked physical keyboards after menu navigation on touch devices.
3. Teammate AI stuck detection fixture: stationary-path handling after grid-cache rewrite.
4. Tunnel entrance intersected a building wall (relocated; re-tested).
5. Quick semi-auto taps between simulation frames were dropped (queued fire edges).
6. Map route timer served stale guidance after mission unload (timer reset on clear).
7. Activation `unshift` reversed `game.enemies`, breaking fixture assumptions and deactivation order.
8. Grenade cooldowns wiped when a dormant unit re-activated.
9. Returning to mission selection crashed the next frame (`encounters` dereferenced while unloaded).
10. District atmosphere (fog/sun/exposure) leaked into Level 1 through the menu path (`applyAtmosphere({})` skipped fog reset).
11. Drawn harbor route clipped a barrier corner with the player capsule (route corrected; verified by the natural walk).

### Environment limitations (unchanged in kind)

The embedded test browser reports `document.hidden === true` with no automatic animation frames, so suites use a deterministic frame driver over the real game classes with synthetic pointer/keyboard events; native pointer lock was unavailable. That makes the harness strong regression coverage but does **not** establish: sustained FPS on real hardware (60 Medium / 30 Low remain targets), physical iOS/Android multitouch, native pointer lock feel, subjective audio/visual acceptance, or a full human playthrough's pacing (the 15–25 min Level 2 estimate is a design figure, not a measured one). Real-device and foreground-browser playtesting remain outstanding.

---

## Historical: Phase 1–2 record — 2026-11-17

Scope: Phase 1 technical foundation and Phase 2 combat slice only.

## Phase 1

Created the Vite entry/configuration, renderer, original procedural harbor, articulated character, shared collision queries, input manager, third-person camera, settings manager, menu/HUD, and startup error fallback.

- `npm install`: passed; 15 packages installed, audit reported 0 vulnerabilities. npm reported esbuild's postinstall was not covered by its allowScripts setting; Vite dev/build/preview nevertheless ran successfully without changing approval settings.
- `npm run dev`: passed at `http://127.0.0.1:5174/`. Port 5173 was occupied; no existing process was stopped.
- Foundation tests: wall rays/sight, collision tunneling, landing on low cover, settings sanitization — passed.
- Browser module integration: walking moved forward, sprinting moved faster and consumed stamina, crouch toggled, jump rose/landed, and Esc paused — passed through deterministic frame driver.
- Initial production compilation passed before combat was connected.

## Phase 2

Added weapon definitions/state, rifle/pistol handling, hitscan and muzzle-obstruction checks, fixed effects pool, synthesized audio, grid navigation, patrol/detection/investigation/search/cover/attack/death behavior, health/armor, restart/defeat/clear flow, real graphics presets, settings UI, and documentation. Rigid character pieces were subsequently merged by material to reduce draw calls.

- `npm test`: **12/12 passed**. Includes ammunition/cooldown, reload conservation/timing, supported fire modes, routing around cover, blocked enemy detection, gradual detection/search expiry, sound range, and armor damage.
- Browser gameplay integration: **24/24 passed** after character optimization. Walking/sprint/crouch/jump, first-person hiding and third-person restoration, weapon switching, semi-auto behavior, reload, rifle modes/three-round burst, paused simulation, visible-target damage/death, patrol, detection/combat, incoming damage, defeat, restart, extraction, restart resource reuse, and captured error check.
- Browser UI/settings integration: **15/15 passed at each of 1280×720, 1366×768, and 1920×1080**. Real preset effects, numeric/boolean settings updates, localStorage write, modal bounds, field manual, menu button/HUD bounds, pause display, and captured error check.
- `npm run build`: passed; creates `dist`. Bundled Three.js approximately 485 KB / 122 KB gzip; game JS approximately 66 KB / 23 KB gzip; CSS approximately 15 KB / 4 KB gzip.
- `npm run preview`: passed at `http://127.0.0.1:4173/`.
- Production clean-origin startup: passed with default settings, original scene, zero captured errors and zero captured warnings. JS, Three.js, and CSS requests returned HTTP 200.
- Production Deploy: enters playing state, starts audio context after activation, creates three ambient oscillator nodes, and activates pointer-lock fallback in this host. Zero captured errors/warnings.
- Production malformed-settings recovery: invalid JSON in this project's localStorage key recovered to defaults with zero captured errors/warnings. Test data was removed afterward.
- Nested deployment: actual `dist` served at `/shadow-strike/` through `tests/serve-subfolder.mjs`; game JS, Three.js, and CSS all returned HTTP 200 beneath the prefix, with zero captured errors/warnings. The temporary server's first fixed port was occupied; it was changed to use an automatically assigned free port.
- Runtime source scan: no remote runtime imports, CDN requests, external fonts, TODO, or FIXME markers. SVG namespace URL is metadata, not a network dependency. Recorded production requests are local only.
- Restart resource allocation check passed across ten restarts. The title scene used approximately 308 draw calls and 14.8K triangles after merging, compared with 399 calls before. These counts are observations, not FPS benchmarks.

## Mobile support update

- Added multitouch joystick/look/fire controls, action buttons for all gameplay actions including extraction, touch sensitivity, safe-area layouts, and Low graphics defaults for new touch devices.
- `npm test`: **15/15 passed**, including joystick dead zone/magnitude/clamping, analog movement speed, and touch sensitivity validation.
- Browser mobile integration: **43/43 passed at each of 390×844, 844×390, and 320×568**. Pointer-event handlers cover simultaneous move/look/fire, cancellation, aim/view toggles, quick pistol taps, reload, crouch, jump, sprint, pause/reset, extraction, target bounds, and hit testing.
- Browser UI integration: **15/15 passed** at 844×390 and 320×568.
- Desktop regression: **24/24 gameplay and 15/15 UI checks passed** at 1280×720 after adding touch support.
- Checks use synthetic PointerEvents and the deterministic frame harness. Physical phone multitouch capture, Safari/Chrome browser behavior, thermal/battery behavior, and sustained mobile FPS have not been measured.

## GitHub automatic deployment verification

- Created and pushed the dedicated private repository `mykelbarua/shadow-strike-black-dawn`, preserving game-only implementation, test, configuration, and documentation commits.
- Connected the existing Vercel project `shadow-strike-black-dawn` to that repository with production branch `main` on the Hobby plan.
- A push of commit `5ea389ef4d27b13c551f7f55d722dbf8c7f5a3f4` automatically created Vercel deployment `dpl_HAnM26vRiqPndDDBSsViWwQ38URQ`, reported `source: git`, `target: production`, and `READY`. No manual CLI deployment was used for this update.
- Verified the unchanged public URL `https://shadow-strike-black-dawn.vercel.app/` serves the mobile JS/CSS bundles with HTTP 200.
- At 390×844, a simulated touch deployment entered `playing` with `touchMode: true`, exposing movement joystick, look surface, fire, aim, reload, jump, crouch, sprint, rifle/pistol selection, view, shoulder, and mode controls. Zero captured errors and warnings.
- Physical iOS/Android device performance remains unmeasured; browser checks use simulated touch events and viewport sizes.

## Limits of this validation

The available in-app browser reported `document.hidden === true` and delivered no requestAnimationFrame callbacks even after its pane was shown. Standard automation click actions consequently timed out while waiting for stable animation frames. DOM-node interaction and page-side button activation worked. Native pointer lock was unavailable, and the implemented fallback activated.

`tests/browser.html` therefore replaces only the animation-frame scheduler with a deterministic driver and imports the same actual game classes. Gameplay checks use input events plus isolated fixtures; the harness is excluded from the production build. Production validation checked startup, bundles, deployment state, audio activation, and settings recovery without pretending to complete a natural live playthrough.

The current model could not inspect the emitted screenshot image. DOM geometry checks establish bounds, not subjective visual acceptance. **Art direction, camera feel, audible quality, native pointer lock, sustained FPS, and natural human encounter balance remain to be verified in a foreground desktop browser.** No 60/30 FPS target is claimed. Full offline operation was supported by local-only assets and request inspection, but the browser's network was not disconnected for a separate offline-mode test.

The five campaign missions, progression/inventory, broader equipment/AI, cinematics, save export/import, and endings remain unimplemented as required by the first-pass scope. See README for the complete feature/limitation list.

## Reproduce

```sh
npm install
npm test
npm run dev
npm run build
npm run preview
```

During development, open `/tests/browser.html`. In that page's developer console, run `runIntegration()` and `runUiIntegration()` to get the individual assertion results. Use a clean origin or clear only `shadow-strike.settings.v1` when checking default settings. For subfolder validation, run `node tests/serve-subfolder.mjs` and open the printed URL.
