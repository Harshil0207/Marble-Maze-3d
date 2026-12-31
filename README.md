> **Campaign 3 update** See the [current difficulty report](docs/v3/REPORT.md) for new controls, version 3 layouts, validation and limitations. Earlier campaign descriptions and test counts below are historical.

# Marble Maze 3D

**Tilt. Navigate. Master the Maze.**

A WebGL 2 tabletop puzzle with 500 Classic levels, ten worlds, and ten modes. Everything needed at runtime is bundled locally. No login, analytics, ad network, purchases with real money, or API keys.

## Browser screenshots

| Home screen | Playing in landscape |
|:---:|:---:|
| [![Desktop menu with the wooden labyrinth and level selector](docs/screenshots/home.webp)](docs/screenshots/home.webp) | [![Oak maze with the timer above the board and controls on the right](docs/screenshots/oak.webp)](docs/screenshots/oak.webp) |

Open **Levels** to revisit unlocked boards, or press **Play** to continue. In landscape, the controls sit beside the board to keep the maze visible.

## Play

For a desktop game without a server, open the supplied **Marble Maze 3D.html** in a WebGL 2 browser. To play on a phone, serve the static build over HTTPS. This also enables offline caching and allows browsers to ask for motion access. Preferences and progress belong to the browser profile and site origin. Moving from the standalone file to a hosted site may create a separate save. Use **Settings → Export save** and **Import save** to transfer progress.

Drag anywhere on the table and hold. Short movements give fine control. Release to level the board or tilt against the marble to brake. Roll into the gold ring at the flag. Stars are optional. A fall adds three seconds and returns the ball to its latest blue check or the start. Classic retries are unlimited. Use the lightbulb for a short route. Hints are free, with an eight-second cooldown after level 10.

**Controls** offers drag, an optional left or right joystick, and device motion. Hold your phone at a comfortable angle and select **Calibrate here**. Recalibrate after changing posture. Motion is optional. If permission is denied or no samples arrive, the game returns to drag controls. Orientation permission depends on a secure context and user interaction, as described in [MDN’s motion permission guide](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static).

| Input | Action |
| --- | --- |
| WASD, arrows, mouse drag, or first gamepad’s left stick | Tilt the board |
| Space | Level the board |
| R | Restart |
| H | Hint |
| C | Classic, top, or follow camera |
| Esc | Pause or go back |
| M | Toggle sound |
| F | Toggle fullscreen where supported |

### Modes

- **Classic Hard** unlocks the next level, updates personal bests and earns coins. Open Levels and swipe horizontally to change worlds. Scroll vertically within each set of 50.
- **Time Attack** gives a route-specific budget. Each star adds five seconds. Your record is the most time left.
- **Zen** hides the gameplay clock. Unlimited retries.
- **Daily Challenge** uses the UTC day as the common seed input. The first win of the day awards 100 coins. Win on consecutive days to build a streak.
- **Endless** gives you three lives per maze. A third fall restarts the board.
- **Expert** requires all three stars and disables checkpoints.
- **Hardcore** gives you three lives without hints or checkpoints.
- **Perfect Run** requires all three stars within par, with three lives and no checkpoints.
- **Living Labyrinth** rotates rings as you collect the three stars to open the centre.
- **Local Challenge** alternates on one device with the same seed. The faster penalty-adjusted time at displayed precision wins. Stars and then falls break ties.

In Classic, the first clear awards 20 coins. Your first three-star result earns another 30 and your first clean run earns 10. Improving an existing best time earns 10. Reopening a panel does not grant another reward. Tap the marble to change finish, table, trail or celebration. The palette opens board finishes. Cosmetics never change physics.

### The ten worlds

The portrait view keeps the timer above the maze and the camera and hint controls within thumb reach. These captures show two board finishes and the celebration after a three-star world finish.

| Bamboo Garden | Galaxy Maze | World complete |
|:---:|:---:|:---:|
| [![Level 101 on a pale bamboo board surrounded by leaves](docs/screenshots/bamboo.webp)](docs/screenshots/bamboo.webp) | [![Level 401 with violet walls and a starfield](docs/screenshots/galaxy.webp)](docs/screenshots/galaxy.webp) | [![Three-star result with gold confetti and a coin reward](docs/screenshots/victory.webp)](docs/screenshots/victory.webp) |

| Levels | World | What to watch for |
| --- | --- | --- |
| 1–50 | Classic Oak | Wide introductory rings, then open pits and blue checkpoints |
| 51–100 | Dark Walnut | Longer routes with branching dead ends |
| 101–150 | Bamboo Garden | Small bridges and rotating arms that retract on a cycle |
| 151–200 | Marble Palace | Roll over the red plate to open the socket |
| 201–250 | Frozen Kingdom | Less friction and damping. Brake early |
| 251–300 | Steampunk Factory | Keys, turning arms and moving platforms |
| 301–350 | Ancient Temple | Diamond-marked hidden switches and bridges that drop after a warning |
| 351–400 | Neon Circuit | Key gates, energy switches and paired blue portals that preserve momentum |
| 401–450 | Galaxy Maze | Reduced gravity, floating disks, magnetic zones and twin boards |
| 451–500 | Master Labyrinth | Keys plus switches, timed passages, and combined mechanisms |

At twin boards, both marbles share the same input. The first to dock stays put while you solve the other chamber. A locked socket requires the indicated key or switch. In the last world collect both. Wait for a rotating arm to sink before crossing. A fallen bridge restores after respawn or a short clear interval.

## Run from source

Use a current Node.js installation with built-in TypeScript stripping, such as Node 22.18+ or 24+, and npm. The project was tested on Node 26.13.1. From the project folder run

```sh
npm install
npm run dev
```

Open the local address Vite prints. For an optimized production build run

```sh
npm run build
npm run preview
```

On Windows systems that restrict PowerShell scripts, use `npm.cmd` for the same commands. `npm run standalone` creates the separate self-contained HTML under `release/`. It includes Three.js, the Rapier compatibility build with embedded WASM, original textures, source-generated effects and license notices. The normal site in `dist/` is the better choice for public hosting and native packaging.

## Deployment

1. Run `npm run build`. It strictly type-checks the source, produces `dist/` and generates a service worker from that build’s file list.
2. Upload the **contents** of `dist/` to any static HTTPS host, preserving filenames and subdirectories. You can also extract the static ZIP directly into the serving directory. Route the folder’s trailing-slash URL to `index.html`. The build uses relative paths.
3. Serve JS with JavaScript MIME types. Enable Brotli or gzip for JS, CSS and JSON. Keep `index.html` and `sw.js` revalidating. Hashed files in `assets/` can have long immutable lifetimes. Keep the worker scoped to its site folder.
4. Load the site once online, allow caching to finish, then test an offline reload. A new cache is generated on each build. Close older tabs to let a waiting update activate. The installable manifest includes mobile icons. Browser storage eviction or clearing site data can remove both cached assets and local saves.

There is no server-side state. No third-party origin is needed during play. Localhost is suitable for desktop development. Do not open the multi-file `dist/index.html` directly through the file protocol. Use the standalone edition for that workflow.

For mobile shells see [Android and iOS packaging](docs/PACKAGING.md). For measured results, scope and limitations see [the test report](docs/QA.md).

## Development map

| Module | Responsibility |
| --- | --- |
| `src/main.ts` | Boot, progress, WASM, errors, offline worker and dev-only debug entry |
| `src/game/` | Fixed-step session, screens and transitions, records, rewards, import/export and save schema |
| `src/maze/` | Seeded topologies, carving, graph search, swept clearance, hazard placement and triangulation |
| `src/physics/` | Rapier world, tilted gravity, collision groups, CCD, moving bodies, sensors and debug lines |
| `src/art/` | Beveled profiles, texture and studio lighting, physical materials, batching, cameras, pooled effects |
| `src/input/` | Pointer capture, keyboard, gamepad, motion permission and calibration |
| `src/audio/` | Web Audio resonance, contact noise, event sounds, local music playback and haptic cues |
| `src/ui/` | Original inline vector icons, dialogs, safe areas and responsive controls |
| `public/levels.json` | Deterministic seed, generator version, accepted attempt, shape, world and par for each Classic board |
| `tools/`, `tests/` | Procedural asset bakers, standalone builder, camera checks, simulated routes and browser tests |

### Simulation and rendering

The physical board stays fixed in metre coordinates. A smoothed tilt quaternion rotates the visual tray. Its inverse transforms gravity into board coordinates. The marble is a 55 g dynamic sphere with CCD. Normal play uses 120 Hz. A new low-quality session uses 60 Hz. Frame interpolation, a substep cap and automatic quality reductions limit the work during slow frames. Game time starts on the first meaningful input. Losing focus pauses the session.

The floor has indexed triangles shared by Three.js and Rapier. Hole loops are subtracted before triangulation. Each wall follows the same paths used for its overlapped box colliders and rounded endpoints. Swept clearance is checked along lines and arcs, including the inside of turns. The generator reserves the required route, prevents star placement behind a terminal socket, and runs additional placement checks before accepting a seed. The longer test suite also drives physical marbles with tilt only.

Open the Vite development URL with `?debug`, then press F2 to inspect Rapier colliders, sensors, graph edges, marble velocity and draw counts. The inspector and its global test handle are excluded from production builds.

### Art and audio

The wooden tabletop and board, mineral and bamboo maps are procedural. `node tools/bake.mjs` regenerates them using seeded noise and local Chrome for WebP encoding. `node tools/icons.mjs` rebuilds the PNG icons from the original mark. The static files are already included. No baking step is required to play or compile.

A procedural studio panorama supplies the reflections. Board contact shadows are drawn into a per-layout decal. Medium and High add shadow maps. Low limits pixel ratio, disables real-time shadow maps and reduces detail. Use Reduced motion and High contrast in Settings as needed.

Rolling noise, impact resonances and event sounds are synthesized on the device after user input. Settings also lets you pick a local music file for the session. No music file is included. The selected audio stays on the device. Vibration is best-effort on supported hardware.

### Tests and maintenance

```sh
npm run check
npm test
npm run test:physics
npm run test:browser
npm run test:stress
npm run build
npm run test:static
npm run standalone
npm run test:portable
```

The browser suites use Playwright Core with a local Chrome installation. For portable tests in both Chrome and Edge run `node tests/portable.mjs chrome msedge`. Generate the current seed table with `npm run catalog` after intentional generator changes. Preserve older generation logic and increment the version before shipping an incompatible change. Saves use `marble-maze-3d.save` in LocalStorage and a versioned JSON envelope. Unsupported saves are protected against automatic replacement.

### Notices

[Three.js](public/three-license.txt) is MIT licensed. [Rapier](public/rapier-license.txt) is Apache-2.0 licensed. [Outfit](public/outfit-license.txt) is supplied under the SIL Open Font License. Retain the bundled notices when redistributing. The visuals and game effects were created for this project.
