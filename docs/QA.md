> **Campaign 3 update** See the [current difficulty report](v3/REPORT.md) for new controls, version 3 layouts, validation and limitations. Earlier campaign descriptions and test counts below are historical.

# Marble Maze 3D 1.0 · Test report

The release was built on Windows with Node 26.13.1, TypeScript 5.9.3, Vite 7.3.8, Three.js 0.188.0 and Rapier 3D Compat 0.21.0. The npm registry was unavailable from this workspace. The working tree used compatible locally installed packages. An offline npm install with those dependencies present succeeded. A fresh network install was not tested.

## Completed checks

| Test | Result |
| --- | --- |
| Strict TypeScript including unused locals and parameters | Passed |
| Vite static build and precache file generation | Passed |
| Automated generator, physics, input, timing and progression tests | 20 passed, 0 failed |
| Distinct reproducible Classic layouts | 500 of 500 |
| Start and star reachability, gate ordering, swept wall clearance, safe spawns, cut-out floor area | 500 of 500 |
| Route simulation at 120 Hz with direct objectives | 500 finishes, 0 falls |
| Route simulation at 60 Hz with direct objectives | 500 finishes, 0 falls |
| Three-star simulation at 120 Hz | 500 finishes with 3 stars each, 28 falls and recoveries |
| Three-star simulation at 60 Hz | 500 finishes with 3 stars each, 27 falls and recoveries |
| Browser menu, gameplay and two joystick positions | 52 layout checks across 13 viewports passed |
| Frame bounds at max tilt | Both whole-board cameras passed sampled projections for all seven board shapes |
| Static site hosted at a nested path | Precache, offline reload, saved preference, keyboard movement and pause passed |
| Standalone file with networking disabled | Chrome and Edge opened locally, handled mouse drag, advanced the timer and paused |
| Android WebView | Emulated Android 17, WebView 145.0.7632.218, 720 × 1600 physical, 360 × 800 CSS pixels. Touch, star pickup, hint, pause, rotation and resume observed |

## How playability was checked

The physics probe in `tools/roll.mjs` follows graph paths with a feedback controller. It reads position, velocity and local gravity and provides a tilt vector. It never teleports the marble, suppresses hazards, edits velocity or disables colliders. On twin boards only one input drives both marbles. The solver replans after a fall and when the first ball docks. The three-star suite makes detours for all collectibles before finishing.

These are **2,000 simulated playthroughs** of the Classic catalog. They establish working physical routes at both rates. They do not establish human difficulty, human completion time or handheld frame rate. Separate focused tests place the ball at a contact or hazard to verify the corresponding trigger, portal cooldown, collapsing bridge, checkpoint and recovery behavior.

The first star-placement pass allowed 69 layouts to route a player through the finish on a detour. The final generator excludes the finish and teleporters during star reachability checks. A separate timing test verifies that equivalent display updates at 30, 60 and 120 Hz produce the same trajectory in the test scenario.

## Browser integration and performance

The Playwright suites use installed desktop browsers with a software WebGL backend. Desktop Chrome tests exercised actual pointer events, touch cancellation, joystick movement, keyboard shortcuts, focus loss, pause, resume, restart, settings, level browsing, all ten world previews, camera changes and JSON save export/import. Motion denial and granted sensor events were simulated. A controlled board-input run solved the first level and verified three-star rewards and a persistent unlock. Tests of secondary mode transitions use fixture positions or clocks to reach result states quickly. Screen hiding was simulated through the visibility handler. WebGL context loss and restoration were induced through the browser extension. The application reloaded the saved progress. An in-flight attempt is discarded on context recovery.

Viewport checks used **320 × 568, 360 × 800, 375 × 667, 390 × 844, 412 × 915, 430 × 932, 667 × 375, 844 × 390, 915 × 412, 768 × 1024, 1024 × 768, 1366 × 768 and 1920 × 1080**. Layout tests examine projected rim points, clipping and intersections with visible controls. Selected screenshots were reviewed by eye. An initial joystick and tip collision at three narrow widths was corrected and both handedness options passed the rerun.

The scene stress test cycles through ten levels and ten finishes ten times. At the same final board, Three.js reported 46 geometries, 13 textures, 8 GPU programs, 80 draw calls and 82,930 rendered triangles. Rapier reported six bodies and 139 colliders. Counts stayed stable on repeated visits. This checks scene resource growth. It is not an OS memory profiler or a physical phone FPS measurement.

The WebView run used a temporary isolated Android emulator connected to the local static preview through ADB and a temporary debug-signed test harness. It predates final decorative, rendering and UI refinements. It used software rendering. The emulator and harness were removed after the run.

## Remaining release checks

- Verify Safari on actual iPhone and iPad hardware, Firefox, Android Chrome on a physical handset and low-memory phones. Check safe area cutouts and orientation sensors at different holding angles.
- Measure sustained FPS, temperature, battery draw, audio latency, vibration and controller behavior on target hardware. No universal 30 or 60 FPS claim follows from headless automation.
- Confirm the optional local audio picker with each platform’s supported codecs. Original sound effects are synthesized. The optional generated instrumental could not be downloaded from the Sound service, so there is no bundled music.
- Test human difficulty, UX and par times with players. Bridges are small movable or collapsing disks spanning real openings. Frozen and cosmic effects are stylized material and gravity changes. On later Ancient Temple boards, approach the diamond or use a hint to reveal the concealed switch.
- Build, sign and device-test native wrappers before publishing to app stores.

## Screenshots

| Chrome, portrait | Android WebView, after a drag |
| --- | --- |
| ![First level](play.png) | ![One star collected on Android](android.png) |

![Rotated Android WebView after resume](rotation.png)

![Master Labyrinth with two marbles](master.png)
