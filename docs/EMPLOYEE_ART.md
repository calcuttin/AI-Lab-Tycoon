# Employee artwork

The existing ID-based SVG in EmployeePortrait stays in use for existing saves, story characters and rivals. New recruits use the same component with a saved tile in public/team/portraits-a.jpg or public/team/portraits-b.jpg. Both sheets are original fictional portraits generated with the built-in imagegen tool and encoded as JPEGs. The Three.js model uses corresponding palette and hair details.

## 3D characters

The editable kit in [art/employees.blend](../art/employees.blend) includes a body, a hidden posing armature and separate collections for interchangeable hair, eyewear and clothing. Use Alt-H in Object Mode to reveal the armature. The file opens in material colors. The reference portraits guide the proportions, hairstyles, clothing, accessories and expressions. All facial features are modeled in geometry.

Run `blender -b --factory-startup --python-exit-code 1 -P scripts/employee_mesh.py` from the repository root to regenerate both the Blender file and the packed mesh data. Save any manual edits under a different name before regenerating. The Blender script defines the reusable source patterns. The game selects and fits the pieces in `src/scene/employeeRig.ts`, with its motion logic in `src/scene/employeeModel.ts`. The game needs neither Blender nor a network service to run.

### Portrait matching and movement

The 50 rows of [portraitFeatures.ts](../src/data/portraitFeatures.ts) follow the portrait sheets from left to right, then top to bottom. Each row shapes the face around the eyes, nose, mouth, cheeks and jaw. Hair, frames and brow attachments follow the same deformation. The employee ID supplies stable details for older saves and individual timing for all employees. The original portrait remains available in one-on-ones alongside the optional 3D view.

[employeeActing.ts](../src/scene/employeeActing.ts) drives the lids, gaze, brows, jaw and mouth corners from the existing employee state and animation clock. [routines.ts](../src/scene/routines.ts) matches partners, aims their gaze and gives both the same conversation timing. One-on-ones use a separate local clock so inspecting an employee leaves the simulation paused. Each rig uses one skinned mesh, with separate props for activities. The Blender export shuffles vertex bytes and delta-encodes indices before compression. The matching decoder runs once per part in [employeeRig.ts](../src/scene/employeeRig.ts).

## Shared generation prompt

Create a single square production sprite atlas for an original realistic startup-management video game. EXACTLY 5 columns and EXACTLY 5 rows of adult employee portrait headshots, 25 total perfectly equal square tiles on a strict mathematical grid, no gutter, no outer margin, no lines, no text at all. Each tile is its own square portrait centered on one unique, believable, fictional adult coworker, shoulders up, natural faces facing the camera or very slight three-quarter angle, both eyes visible and at 45% of tile height, full hair visible, head occupies about 65% of height. Designed for round avatar crops. Art direction: beautifully lit realistic painterly digital character portraits for a premium narrative game, natural human proportions, lifelike eyes with catchlights, subtle skin texture, sculpted planes, subtle brushwork in the hair, soft window light from upper left, warm reflected light, understated matte finish. No cartoons or large heads. Every portrait has an individual softly blurred plain muted sage, slate blue, warm tan or dusty apricot backdrop. An authentic diverse California tech startup team aged 23 to 58, a mix of men and women, varied ethnicities, skin tones from fair to deep brown, face shapes, hairstyles from tight curls to neat fades to bobs and long hair, some with glasses and some with facial hair. Candid personalities, a few reserved, many relaxed warm small smiles. Contemporary casual smart workplace clothing with distinct colored jackets, overshirts, sweaters or tees. No celebrity likeness, no brands, no hats, no logos, no lettering, no collages within tiles. Render the 25 portraits edge to edge filling the entire image with uniform aligned rows.

## Variations in sheet order

Start the top left tile with a dark-haired woman in a teal shirt. Scatter warm ochre, forest, denim, rust and plum clothing throughout.

This is the second roster. Start the top left tile with an older Black man with short salt-and-pepper hair and a navy overshirt. Include both junior and senior adults. Scatter terracotta, navy, lavender, emerald, and ivory clothing throughout.
