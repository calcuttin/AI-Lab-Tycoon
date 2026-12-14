# Founder workspace UI

The game remains a satire inspired by HBO’s *Silicon Valley*: a garage startup, outsized egos, venture-capital incentives, and the gap between a world-changing pitch and a working product. Keep operational labels clear; put the jokes in descriptions, empty states, mentor advice, and story events.

## Interface

`src/index.css` defines the shared charcoal, sage, and lime palette, typography, borders, spacing, focus states, and responsive layouts. `src/components/ui` contains the button, badge, page-heading, native dialog, and SVG icon components. Native dialogs trap focus, restore it on close, and own keyboard input. Forced event choices cannot be dismissed without a choice.

Headquarters is the default view. The first launch checklist stays beside the garage until a product ships. The original welcome guide is in the game menu under How to play. The clock waits while a story, event, investor meeting or monthly report is open. Financial metrics, the interactive office, active projects, and Erik’s unsolicited advice share one screen. Cash and monthly overhead come from the store; the overhead coverage estimate is cash divided by payroll plus rent, not a profit forecast. Team, project, office, story, and onboarding flows use the shared components. Other management screens use the updated typography and palette.

Navigation becomes an icon rail on smaller screens; the inspector stacks beneath the office. Labels remain available to assistive technology. The application uses system fonts and does not depend on a remote font request.

## The Valley and launch feedback

`src/store/valley.ts` defines the five founders, the release order, the forecast and the reviews. A completed project captures its actual workdays and active team. A release transfers up to 0.25 percentage points per star plus 1.5 for a win from that rival, subject to a reserve. The review and response live on the product. The daily finance calculation and product cards share `launchIncome`. Older releases keep their original earnings and have no synthetic reviews.

`src/store/investors.ts` owns round thresholds, counteroffers and the founder stake. Meetings arrive on a subsequent day. An accepted round starts a seven-day cooldown. Passing waits fourteen days and makes the next invitation quiet. Pending terms, responses and signed deals survive a reload. The dialog itself stays closed after loading. Reopen it in The Valley, Projects or Headquarters.

`src/scene/officeEvolution.ts` adds the trophy shelf and decorative furniture to the architecture in `src/scene/architecture.ts`. Buying equipment replaces the decorative props. Only purchased equipment provides bonuses. The progress strip in `OfficeJourney` and the scene use the same office layout and milestone counts.

## Starting garage

The original `hacker_den` save ID, starting rent, equipment IDs and hiring capacity stay in place. The garage has two desks until a third person joins. Later hires add tables automatically. The garage-only backdrop, workbench, lamp and door are in `src/scene/garage.ts`. The whiteboard makes way for the trophy shelf after the first release.

Players can click the 3D door or use its button even while paused. Reduced motion snaps the door to its destination. Lighting and door position are local viewing choices, and reset on leaving Headquarters. Neither changes the simulation or the saved company.

## Original 3D objects

`src/scene/officeObjects.ts` builds editable Three.js assets in meters, with Y up:

- Workstations with wood edge detail, monitor stands, code screens, keyboard textures, mouse pads, mugs, and computer towers
- Wheeled office chairs and seated/standing staff
- Server racks with drive bays and activity LEDs
- Coffee counters, an espresso machine, steam, and kitchen appliances
- Upholstered sofas, cushions, plants, shelving, storage boxes, meeting tables, and exercise equipment

`src/scene/createOfficeScene.ts` assembles the cutaway room, concrete materials, windows, whiteboards, wall signage, lighting, and shadows. These are actual 3D meshes and original procedural textures, not emoji props or a static background image. The art direction is a detailed, stylized architectural miniature rather than photographic character rendering.

## Moving up

Explore expansion shows the next lease with the current roster, trophies and equipment. The preview uses the same relocation rules as the move. Only signing changes the office. Each move reveals the new floor and the number of extra seats. The three camera stops in `src/scene/officeTours.ts` work in the preview and after the move.

- House 404 connects the living room and kitchen to a garage workshop with the original tool bench and rolling door.
- Sunset Works has a private coworking suite, factory windows, a working turntable and sidewalk tables.
- West Wing shares floor five with another tenant behind a glass partition.
- Garden Loft opens the entire floor under a glass roof with a koi pond.
- Skyline Floors has three leased floors, three clocks, nearby rooftops and a telescope terrace.
- AI Lab Tower has a private lift bank, illuminated facade, street signage and rooftop club.
- Innovation Campus has solar roofs, a skybridge, a fountain and a circulating shuttle. More windows light up at night as the team grows.

The larger properties use one interactive cutaway with the surrounding floors or wings modeled in the scene. The lease is saved before its film starts. The simulation stops during playback. Continue, skip, a missing video or a buffering timeout leave the lease intact. Workspace settings control automatic move-in playback independently of the intro. Players can replay any unlocked location without changing offices. Each new movie is a six-second landscape shot. A narrow screen shows the whole picture with the office details beneath it.

The Customize office controls save flooring, accent finish, extra plants and lighting with the company. Preview lighting stays local to the preview. Compatible areas support free moves and swaps. A short camera move shows the actual equipment after installation or upgrade. Reduced motion suppresses automatic films and equipment camera moves.

## Employees and relationships

`src/store/teamStories.ts` chooses representative scenes in twelve-day blocks. The same plan drives the daily simulation, room inspector and 3D office. Equipment, roles, traits, project assignments and relationships influence who takes part. A conversation or short break keeps each employee’s project assignment and desk. Team members also work together at their desks before an amenity is installed. The scene is a sample of the workday. It does not imply a twelve-day coffee break.

Existing employee IDs keep their original vector portrait and model palette. A new recruit’s saved portrait index selects a tile from [the portrait sheets](EMPLOYEE_ART.md) and the corresponding clothing, skin tone, hairstyle and accessories for the model. `src/scene/employeeModel.ts` creates jointed figures. `src/scene/routines.ts` moves them between assigned desks and equipment. `src/scene/officePaths.ts` calculates routes from the furnished floor, using penalties to avoid obstacles while allowing the route to end inside a chair or on a treadmill. The camera can follow one person. Ambient movement stops during a pause. Reduced motion skips camera transitions and travel.

The optional `Employee.life` field stores energy, recorded releases, relationships by employee ID, the last check-in and eight recent memories. Older saves start tracking on their next workday without invented hire dates or releases. Project work uses energy according to the office policy. At less than 25 energy, a working employee loses 0.35 extra morale daily. Restorative routines recover 1.1 energy per day. A bond of 6 marks a trusted collaborator, and 20 marks a friend. New relationship milestones add up to two morale points per day.

A one-on-one pauses the clock without changing the player’s chosen speed. Each employee can receive one supportive check-in every fourteen days. Recognition adds five morale. Protected evenings add two energy daily for seven days and one morale, or four if energy is below 45. Pairing adds four bond points and two morale to each teammate and reserves both colleagues for a week of shared desk sessions. Project assignments stay intact. Decisions save immediately, and the conversation closes on reload.

The Team inbox uses the employee’s saved `career` record. Requests are independent of the check-in cooldown. Routine requests expire after 21 game days. Strain rises with exhaustion, conflict, low morale and refused or missed requests. Responding constructively, taking leave and receiving support lower it. When strain reaches 100 the employee can give notice. The clock pauses when the notice appears. Resuming gives the player 14 game days to respond. Unresolved notices remove the person from active teams, leave a record in recent resignations and cost close friends four morale.

Leave keeps the employee on payroll and reserves their desk and project assignment. The office, training, project forecasts, research and contract eligibility exclude employees on leave. They recover ten energy per day and return automatically.

Orbit, zoom, camera reset, and daylight/evening controls are presentation controls only. Clicking a room area opens its furnishing inspector; the labeled area buttons offer the same operation without interacting with the canvas. If WebGL is unavailable, office purchases remain usable through those controls.

## Lifecycle and performance

The office is lazy-loaded separately from the title and management screens. Later offices batch repeated opaque meshes using instancing. The originals stay on a separate picking layer for furniture selection. Animation updates only the moving instances. Rendering is capped at 30 fps, skips hidden/offscreen views, and stops issuing render calls while a paused camera is stationary. Device pixel ratio is capped at 1.75. Resize adjusts the camera field of view for narrow screens.

Scene cleanup stops the animation loop, disconnects observers, disposes controls, textures, materials, geometries, shadow maps, and the renderer. See the [Three.js renderer documentation](https://threejs.org/docs/pages/WebGLRenderer.html).

Purchases, office size, launch counts, signed deals and changes to roster or assignments rebuild the scene. Changes to morale or project progress do not rebuild it. Selection and pause updates are applied to the existing controller.

`src/data/officeRelocation.ts` transfers equipment to compatible slots when offices expand. Equipment without a matching area remains visible as a carried item with working upgrade/sell controls. Older saves with unmatched slot IDs are supported by the same area resolver.

## Validation

Run `npm test`, `npm run lint`, and `npm run build`. The management workflow tests cover funded project creation, occupied teams, funding changes, signing costs, capacity limits, staff departures, and modal keyboard handling. Relocation tests cover equipment and bonus preservation across all office tiers.

Manual browser checks should include: hire a teammate, assign a project, play/pause, purchase and level an amenity, move offices, install a server rack, switch lighting, orbit/zoom/reset, save/reload, and inspect Headquarters and a dialog at a 390px viewport.

## Cinematic Valley opening

The opening runs for 576 frames at 24 fps. A six-second descent from orbit follows the coast into San Francisco Bay. The final cloud layer overlaps the first 12 frames of the 336-frame miniature city shot. The final four seconds reuse frames 97–192 of the matching **Found a startup** movie. The door motor and work light cues follow the action in Garage 404. [OpeningFilm](../src/components/OpeningFilm.tsx) selects a 1920 × 1080 or 720 × 1280 H.264 file at mount. Each uses its own camera and the same stereo AAC score. A first-frame poster covers buffering, and the final frame becomes the menu backdrop.

Space pauses or resumes. Escape and Enter skip when a control is not focused. The timeline has eight chapter buttons. Playback pauses in hidden tabs. The game bypasses automatic playback for reduced motion and skip preferences. Explicit replay from a running company returns to the same session. If autoplay with audio is blocked, the film tries silent playback without modifying saved preferences. A decode error or prolonged buffering returns to the menu.

**Found a startup** plays a separate eight-second shot after the player confirms a new company. The camera leaves downtown, follows the train and drops to the garage. [The garage set](../scripts/film/arrival.py) includes a sectional door and a timed work light. This film has four chapters, its own score and both camera formats. The company is saved before playback. Office modules load during the trip and the simulation starts on arrival. Enter garage, playback failure and a 12-second loading timeout all lead to the same office. Continue, reduced motion and the saved skip preference bypass this trip.

### Rebuilding the films

Use Blender 4.5, Python 3 with NumPy and Pillow, and a C++17 compiler with zlib. The opening encoder reads `public/intro/founding.mp4` and `public/intro/founding-portrait.mp4`. If either file is missing or the arrival has changed, rebuild the arrival first using the commands below. On macOS the city builder uses Arial Black and Arial Rounded Bold from the system fonts. Other systems fall back to Blender's built-in font. Run these commands from the repository root with Blender on your path.

The orbit renderer uses [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) and [Natural Earth II shaded relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/). The Bay Area uses 2024 [US Census Bureau TIGER/Line](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html) primary and secondary roads and [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. The local street pattern and miniature city are fictional. The preparation script checks the source data against SHA-256 hashes and caches it locally. The game plays the encoded files offline.

```sh
python3 scripts/film/test_streets.py
python3 scripts/film/geography.py
c++ -O3 -std=c++17 scripts/film/descent.cpp -lz -o art/opening/descent
(cd art/opening && ./descent && ./descent --portrait)
python3 scripts/film/score.py
blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --samples 10
blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --portrait --samples 10
blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py --
blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py -- --portrait
```

The arrival uses the city builder with a different camera and a fully modeled garage. It can be rendered independently.

```sh
python3 scripts/film/score.py --founding
blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --founding
blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --founding --portrait
blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py -- --founding
blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py -- --founding --portrait
```

The encoder writes browser files and posters to `public/intro`. Add `--master` to the landscape encoding command for a higher-bitrate local copy. The editable Blender scenes, original cue, render frames and master live in `art/opening` and are ignored by Git. Regenerating the scenes overwrites local edits, so save custom variants under another name. The older real-time intro sources remain available outside the production bundle.

### Office arrival movies

The seven later move-ins use the shared city and the buildings in `scripts/film/moves.py`. The house also reuses the original garage set. Generate the scores, render the shots and assemble the browser files using these commands. The final command optionally creates a local 42-second compilation.

```sh
for tier in house small half medium large building campus; do
  python3 scripts/film/score.py --move "$tier"
  blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --move "$tier"
  blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py -- --move "$tier"
done
blender -b --factory-startup --python-exit-code 1 -P scripts/film/encode_opening.py -- --reel
```
