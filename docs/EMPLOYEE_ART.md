# Employee artwork

[employeePortraitKey](../src/data/staffPortraits.ts) keeps the portrait card, office and one-on-one view on the same identity. It resolves a saved tile from the two 25-person portrait sheets in `public/team`, or one of the 100 individual portraits in `public/images/staff`. Older employees without a saved portrait keep their original ID-based fallback.

## 3D characters

The editable kit in [art/employees.blend](../art/employees.blend) includes a body, a hidden posing armature and separate collections for interchangeable hair, eyewear and clothing. Use Alt-H in Object Mode to reveal the armature. The file opens in material colors. The reference portraits guide the proportions, hairstyles, clothing, accessories and expressions. The rig models the face, eyelids, lips and jaw in geometry. [employeeSurface.ts](../src/scene/employeeSurface.ts) adds fine skin, eye, hair and fabric detail in the game.

Run `blender -b --factory-startup --python-exit-code 1 -P scripts/employee_mesh.py` from the repository root to regenerate both the Blender file and the packed mesh data. Save any manual edits under a different name before regenerating. The Blender script defines the reusable source patterns. The game selects and fits the pieces in `src/scene/employeeRig.ts`, with its motion logic in `src/scene/employeeModel.ts`. The game needs neither Blender nor a network service to run.

### Portrait matching and movement

The 50 rows of [portraitFeatures.ts](../src/data/portraitFeatures.ts) follow the portrait sheets from left to right, then top to bottom. Each row shapes the face around the eyes, nose, mouth, cheeks and jaw. Hair, frames and brow attachments follow the same deformation. The employee ID supplies stable details for older saves and individual timing for all employees. The original portrait remains available in one-on-ones alongside the optional 3D view.

### Facial shapes and hair

The rig uses original shapes inspired by Blender Studio’s guides to [grouping facial movements](https://studio.blender.org/training/realistic-human-research/the-shapes-approach/) and [sliding skin over the underlying form](https://studio.blender.org/training/realistic-human-research/creating-facial-shapes/). In Blender, inspect **Cheek lift** on the base face and **Part lips** on the upper lip, lower lip and mouth of either smile variant. Preview all three mouth keys at the same value to keep their edges together. In the office the cheek bones drive the lift independently on each side. The upper lip’s depth scale controls lip separation while jaw rotation controls speech. The exporter packs key offsets in signed steps of 1/32 mm into the three bytes used for strand direction on hair vertices.

Each eye has its own arch above the line between its corners and a flare toward the temple. Keep both pairs of measurements in `employeeEyes.json` in portrait order. Blender projects the lid grids onto the base head and stores the triangle indices and interpolation weights in `lidAnchors`. The renderer uses these weights to match the light and color at the seam after fitting each head. The base part must stay first in the mesh.

Blender casts short rays around each lock to estimate how much light reaches it through neighboring hair. Each cross section has one visibility value from 0 to 15. The game stores it in the radius of the circular texture coordinates, leaving the angle free for strand highlights. The office supplies the current light direction and reflections. Loose sections blend between the head and temple bones as the employee turns.

### Rebuilding portrait materials

Keep the 50 sheet tiles first, then the 100 staff portraits in ID order. A staff portrait and its original in `art/staff` must share the same crop. From the repository root on macOS with Blender 4.5 on the path, run both steps after replacing art.

```sh
swift scripts/portrait_fit.swift /tmp/vibe-employee-features.json
blender -b --factory-startup --python-exit-code 1 -P scripts/employee_skin.py -- /tmp/vibe-employee-features.json
```

Vision measures the bundled art locally. [portraitFit.json](../src/data/portraitFit.json) contains proportions relative to eye spacing. [skinTones.txt](../src/data/skinTones.txt) contains a 44 × 68 field per face for vertex shading while a texture is loading or unavailable. The temporary landmark file supplies the full precision coordinates to [employee_skin.py](../scripts/employee_skin.py).

Blender fits the portrait to the neutral head in millimetres, reduces directional lighting and separates eyebrow, eyelid and lip pigments from the face. [employeeEyes.json](../src/data/employeeEyes.json) holds the sampled iris color and the left and right differences in lid width, opening and tilt. The flexible lids sample narrow strips within the masked eye sockets. The game shades the iris, tear film and pupil independently of these strips so the eyes can move and blink. The animated eyes, teeth and glasses have their own geometry or shading. The brow and lip samples occupy the top 28 mm of the texture tile above the forehead. Keep the coordinate ranges in sync with [employeeSurface.ts](../src/scene/employeeSurface.ts) when changing the bake. The renderer interpolates strand directions from the fitted mesh for hair highlights. The fitting pass also samples the density of locks around the forehead and temples to shade nearby skin. Keep the explicit triangle order for open facial surfaces when exporting. Recalculating the outside of an open lid in Blender can reverse its winding and make the game hide it.

Ship both Vision outputs together with [employeeEyes.json](../src/data/employeeEyes.json), [employeeSkin.json](../src/data/employeeSkin.json) and `public/team/skin-0.jpg` through `skin-5.jpg`. Each sheet holds 25 tiles of 224 × 224 pixels. The office shares each loaded sheet among its employees. Older characters without a reference retain their procedural palette. No landmark file is shipped.

### Preview and animation

Run `npm run dev` and open `/?employee-study=1` to compare the live characters with their reference portraits. Select a portrait to isolate it, rotate the camera and try Conversation, Keyboard, Coffee and Walking. Use `/?employee-study=1&first=63&solo` to open staff-14 directly. The studio runs separately from saved companies.

Open `/?office-study=compare` in development to check Taylor and Morgan at their actual desks and the Coffee Corner. Select **Hands** to inspect the typing or coffee grip. **Replay pickup** restarts the reach with that camera. **Compare all** places the same two portraits beside the three activities without loading a saved game.

Use `/?office-study=compare&activity=faces&pair=1&time=2.4` for two coworkers at a time beside their reference portraits. Pairs 1 through 4 cover eight coworkers. **Play** runs both angles on the same clock. Select a view to orbit the head or use **Save headshots** from the grid to export the current pair. **Reset** restores the chosen instant. Append `&live=1` for playback on load when reduced motion is off. The camera softens distant surfaces during close employee tracking on supported devices.

Run `npm test -- src/scene/employeeEyes.test.ts src/scene/employeeSurface.test.ts src/scene/employeeRig.test.ts src/scene/employeeActing.test.ts` after regenerating. The tests check all 150 eye fits, moving lid edges, matched mouth boundaries, expression timing, hair motion and shading data, front-facing surfaces, texture access and display tracking. Verify shader compilation and lighting in the browser as well.

[employeeHands.ts](../src/scene/employeeHands.ts) solves each arm from a wrist target. Typing uses the keyboard height, articulated finger pads and an alternating stroke sequence. Coffee Corner uses the installed worktop height, a fixed mug position through pickup and release, and a sip target that follows the moving lip joint. The contact tests measure the animated geometry in the furniture’s local coordinates and check the cup against the rim and lip.

[employeeActing.ts](../src/scene/employeeActing.ts) drives the lids, gaze, brows, jaw and mouth corners from the existing employee state and animation clock. [routines.ts](../src/scene/routines.ts) matches partners, aims their gaze and gives both the same conversation timing. One-on-ones use a separate local clock so inspecting an employee leaves the simulation paused. Each rig uses one skinned mesh, with separate props for activities. The Blender export delta-encodes positions and indices and groups vertex bytes by column before compression. The matching decoder runs once per part in [employeeRig.ts](../src/scene/employeeRig.ts).

## Shared generation prompt

Create a single square production sprite atlas for an original realistic startup-management video game. EXACTLY 5 columns and EXACTLY 5 rows of adult employee portrait headshots, 25 total perfectly equal square tiles on a strict mathematical grid, no gutter, no outer margin, no lines, no text at all. Each tile is its own square portrait centered on one unique, believable, fictional adult coworker, shoulders up, natural faces facing the camera or very slight three-quarter angle, both eyes visible and at 45% of tile height, full hair visible, head occupies about 65% of height. Designed for round avatar crops. Art direction: beautifully lit realistic painterly digital character portraits for a premium narrative game, natural human proportions, lifelike eyes with catchlights, subtle skin texture, sculpted planes, subtle brushwork in the hair, soft window light from upper left, warm reflected light, understated matte finish. No cartoons or large heads. Every portrait has an individual softly blurred plain muted sage, slate blue, warm tan or dusty apricot backdrop. An authentic diverse California tech startup team aged 23 to 58, a mix of men and women, varied ethnicities, skin tones from fair to deep brown, face shapes, hairstyles from tight curls to neat fades to bobs and long hair, some with glasses and some with facial hair. Candid personalities, a few reserved, many relaxed warm small smiles. Contemporary casual smart workplace clothing with distinct colored jackets, overshirts, sweaters or tees. No celebrity likeness, no brands, no hats, no logos, no lettering, no collages within tiles. Render the 25 portraits edge to edge filling the entire image with uniform aligned rows.

## Variations in sheet order

Start the top left tile with a dark-haired woman in a teal shirt. Scatter warm ochre, forest, denim, rust and plum clothing throughout.

This is the second roster. Start the top left tile with an older Black man with short salt-and-pepper hair and a navy overshirt. Include both junior and senior adults. Scatter terracotta, navy, lavender, emerald, and ivory clothing throughout.
