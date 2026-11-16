# Local assets

This vertical slice generates all visual models, textures, and sounds locally. No runtime downloads or commercial game assets are used.

- `src/rendering/CharacterModel.js`: replace the procedural rig here with a locally bundled GLB plus an AnimationMixer. Keep the `group`, `muzzle`, `animate`, `setWeapon`, and `dispose` interface. On loading failure, retain the procedural model.
- `src/world/Level.js`: original harbor geometry and generated textures. Future environment assets must retain the collision bounds used by gameplay.
- `src/audio/AudioManager.js`: original Web Audio synthesis; future audio files can replace sound methods while preserving user-gesture activation and silent fallback.

Place any future licensed models, textures, or audio in subdirectories here. Record source and license beside each imported asset. Reference public files with `import.meta.env.BASE_URL` or import files from `src` so Vite can generate relative deployment paths.
