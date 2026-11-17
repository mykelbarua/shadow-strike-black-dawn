# SHADOW STRIKE: BLACK DAWN

An original single-player tactical action prototype set on the coast of Vardona. Captain Arin Vale must break a Dominion Front cordon, neutralize six guards, and secure the north gate.

**Version 0.2.0 implements Phase 1 and Phase 2 only.** This is one compact, replayable combat encounter, not the five-mission campaign or a 30–60 minute game.

## Run locally

Requires Node.js 20.19+ or 22.12+ to build, and a current desktop or mobile browser with WebGL 2 and hardware acceleration. Development was validated with Node.js 26.13.0.

```sh
npm install
npm run dev
```

Open the local address printed by Vite. It normally uses `http://127.0.0.1:5173`; Vite chooses the next port if that port is occupied. During this implementation it used **http://127.0.0.1:5174**.

Build and preview the production game:

```sh
npm run build
npm run preview
```

Preview normally uses **http://127.0.0.1:4173**. Do not open `index.html` with a `file://` URL. No internet connection is required after npm dependencies are installed. Runtime assets, procedural textures, fonts, and synthesized sounds need no remote services.

## Play

Click **Deploy to Checkpoint** to begin. Neutralize all six guards, follow the road to Gate 03 at the far end of the harbor, and press **E** near the illuminated extraction marker. Use containers and concrete barriers to block sight and fire. Flank the center road for alternate approaches. Crouching delays detection; sprinting and gunfire can attract nearby guards.

| Control | Action |
| --- | --- |
| Arrow keys | Move relative to camera |
| Mouse | Look |
| Tab / Left mouse | Fire; automatic weapons support hold |
| Right mouse, held | Aim; movement slows |
| Shift, distinct press | Switch to next weapon |
| X, held | Sprint, consuming stamina |
| Left/right Ctrl, held | Crouch |
| C | Toggle crouch |
| Space | Jump; low cover can be jumped onto |
| R | Reload from limited reserve ammunition |
| 1 / 2 | Kestrel AR-4 rifle / Vesper P-9 pistol |
| Mouse wheel | Switch weapons |
| B | Cycle supported fire modes; rifle auto/semi/burst, pistol semi |
| V | Toggle first-person aiming preference; takes effect while aiming |
| Q | Switch camera shoulder |
| E | Extract at the north gate after eliminating the guards |
| Esc | Pause/release mouse; close settings/manual first when open |
| F3 | Toggle performance readout |

Click Resume to resume a paused operation. Restart checkpoint resets player, enemies, ammunition, and encounter statistics. Losing browser focus pauses gameplay. If mouse capture is unavailable, the game falls back to cursor movement over the canvas; this fallback has a limited range compared with pointer lock. Normal desktop Chrome/Edge/Firefox is recommended for full mouse-look testing.

## Mobile controls

Touch controls appear automatically on phones/tablets or after touch interaction. Landscape is recommended; portrait is also supported.

- Drag the **left stick** to move. Small deflections walk more slowly.
- Drag the **right side** to look. Hold **FIRE** to shoot; drag the fire button while holding to turn and shoot together.
- Tap **AIM** or **SPRINT** to toggle. Firing cancels touch sprint; aiming and sprinting are mutually exclusive.
- Tap **CROUCH**, **JUMP**, **RELOAD**, **RIFLE**, or **PISTOL** for their actions.
- **VIEW**, **SHOULDER**, and **MODE** change aim view, camera shoulder, and fire mode.
- Tap **Ⅱ** to pause. Tap **EXTRACT** when it appears at the cleared north gate.
- Adjust **Touch sensitivity** separately in Settings. New touch devices default to **Low** graphics unless a saved preset exists.

Touch movement, look, and firing support multiple simultaneous fingers. Pause, focus loss, rotation/resize, and restart clear held input. Mobile browser scrolling is disabled on gameplay surfaces while menu/settings content can scroll. Real device performance varies; physical iOS/Android playtesting is still recommended.

## Implemented

- Locally bundled Three.js, Vite, HTML/CSS, and JavaScript ES modules.
- Original procedural harbor: container lanes, concrete cover, checkpoint gate, fencing, distant cranes/city, water approximation, fog, floodlights, and buffered rain.
- Articulated procedural player and guards; walk/sprint/crouch/jump, stamina, acceleration, ground/cover collision, smooth third-person camera, camera collision, aim zoom, first-person aim, and shoulder switching.
- Rifle and pistol with distinct damage, capacity, reserves, timing, spread, range falloff, recoil/recovery, reloads, empty reload timing, and fire modes. Switching cancels the active reload.
- Camera hitscan plus a muzzle-obstruction check, approximate head/torso/leg hit zones, bounded tracers/flash/impact/shell effects, and finite ammunition. Solid cover does not permit penetration in this slice.
- One guard archetype: waypoint patrol, distance/view-angle/crouch-sensitive detection, line-of-sight occlusion, sound investigation, limited nearby communication, last-known-position searching, cover seeking, retreat movement when injured, imperfect attacks, damage, and death.
- Health, armor, stamina, detection HUD, hit/kill markers, damage vignette, objective, weapon/ammo/fire-mode display, extraction prompt, and encounter results.
- Main menu, field manual, pause/resume, restart, defeat, and cleared screens.
- Low/Medium/High presets adjust resolution scale, shadow availability/resolution, far plane, and rain density. FOV, sensitivity, invert Y, reduced camera motion, master/atmosphere/effects volume, mute, and performance display apply immediately.
- Validated localStorage settings with safe defaults for missing/corrupted data. No campaign progress is saved yet.
- Original Web Audio synthesis for weapons, reloads, footsteps, impacts, damage, alerts, rain, and a restrained ambient drone. Audio starts after user interaction and gracefully falls back to silence.
- Instanced environment details, merged rigid model parts, shared geometry/materials within assets, fixed effects/rain pools, and explicit disposal.

## Project structure

```text
src/
  main.js                     Bootstrap, startup fallback, diagnostics
  core/                       Game orchestration and validated settings
  input/                      Keyboard, mouse, multitouch, pointer lock, focus handling
  player/                     Movement, health/armor, camera
  combat/                     Weapon handling and hitscan
  ai/                         Guard behavior and grid navigation
  world/                      Procedural harbor and shared collision queries
  rendering/                  Renderer, articulated models, pooled effects
  audio/                      Original Web Audio synthesis
  ui/                         Menus, modal settings, HUD, results
  data/                       Weapon definitions and ammunition state
  style.css                   Desktop interface
  mobile.css                  Touch controls and phone layouts
public/
  favicon.svg                 Original insignia
  assets/README.md            Asset policy and replacement points
tests/
  *.test.js                   Node unit/regression tests
  browser.html                Development-only deterministic frame harness
  browser-integration.js      Browser gameplay/UI integration checks
```

The development harness is not an entry point in the production build. The production bootstrap exposes a read-only `window.shadowStrike.snapshot()` diagnostic object; it cannot change gameplay state.

## Verification

```sh
npm test
npm run build
npm run preview
```

See [VALIDATION.md](VALIDATION.md) for actual checks, results, and environment limitations. To rerun the browser checks during development, open `/tests/browser.html` and evaluate `runIntegration()`, `runMobileIntegration()`, or `runUiIntegration()` in browser developer tools. The harness advances normal game updates deterministically because some embedded browser hosts suspend animation frames while hidden. The combat fixtures intentionally isolate behavior; they are not an end-to-end human playthrough or a performance benchmark.

## Static hosting

`npm run build` creates `dist/`. Upload **the contents of `dist`** to an ordinary static host (GitHub Pages, Cloudflare Pages, Netlify, Vercel, itch.io HTML5, or another static server). `vite.config.js` uses `base: './'`; JS/CSS/favicon paths are relative, supporting subdirectories. The game uses internal state rather than URL routes, so no SPA routing fallback is required. Serve with HTTP(S), including locally through Vite preview.

## GitHub and automatic Vercel deployments

The dedicated private repository is [mykelbarua/shadow-strike-black-dawn](https://github.com/mykelbarua/shadow-strike-black-dawn). Its `main` branch is connected to the existing Vercel project. Pushes to `main` trigger production builds at **https://shadow-strike-black-dawn.vercel.app/**. Vercel uses `npm run build` and publishes `dist/` on the Hobby plan.

For the simplest ongoing workflow, clone the dedicated repository into a separate folder, make changes there, then commit and push:

```sh
git clone https://github.com/mykelbarua/shadow-strike-black-dawn.git
cd shadow-strike-black-dawn
npm install
# Make and test changes, then:
git add <changed-files>
git commit -m "Describe the completed change"
git push origin main
```

This original workspace belongs to a larger parent repository. Its parent `origin` is unrelated to the dedicated deployment repository. To publish changes from this workspace, first commit only this game's changed files on the task branch, then run from the parent repository root:

```sh
git subtree push --prefix="SHADOW STRIKE BLACK DAWN" https://github.com/mykelbarua/shadow-strike-black-dawn.git main
```

Do not push the parent repository's unrelated projects to the dedicated game repository. `.vercel/`, dependencies, build output, and environment files are ignored.

## Known limitations and later phases

- No campaign missions, boat arrival cinematic, Maya rescue, dialogue/radio voice acting, story documents/codex, branching decision, or endings yet. The brief establishes the original setting only.
- No inventory/loadout editor, attachments, additional weapon categories, melee, throwables, healing/repair supplies, drones, vehicles, alarms, security cameras, breakable lights, or destructible props yet.
- No prone, vault animation, ladders, leaning, fall damage, bleeding, suppression, directional damage arrow, or tactical gear. Jumping onto low cover is implemented; an authored vault system is not.
- One simplified guard type and grid navigation. Cover seeking is basic; no coordinated squad flanking, grenade tactics, body discovery, or dynamic navigation mesh.
- Models use procedural rigid-part animation, not skeletal motion capture. Weapon recoil is animated but detailed hand/weapon pose alignment is approximate. First-person aim hides the character and uses a reticle; there is no separate first-person weapon model.
- Near-future night aesthetic is stylized procedural geometry. Puddles/water approximate reflective surfaces; no ray tracing, true planar reflections, bloom, or post-processing pipeline.
- Graphics presets are real; independent texture/effects/shadow/AA controls and frame-rate cap are future work. Browser/device pixel ratio affects final resolution.
- Only settings persist. Campaign checkpoints, Continue, mission selection/replay, save import/export, and progress reset arrive with campaign work. They are not shown as inactive menu buttons.
- Desktop mouse/keyboard and mobile touch are supported. No gamepad, key rebinding, subtitle configuration, or separate dialogue volume yet.
- 60 FPS Medium / 30 FPS Low are targets, not verified hardware claims. The embedded test browser reported a hidden document and suppressed animation frames. Native pointer lock, subjective visual/audio quality, sustained FPS, and a natural human combat playthrough still need testing in a foreground desktop browser.
