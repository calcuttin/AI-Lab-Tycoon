"""Project the nameplates from the source Blender scenes into their movie frames.

Run after rebuilding the arrival films with opening.py and encode_opening.py:
blender -b --factory-startup --disable-autoexec -P scripts/film/export_sign_tracks.py
"""
import json
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]


def eaves(camera, surface, width, y, z, height):
    # Intersect each gable trim with the plaque along the camera rays. The
    # lower edge of the trim is a shallow V in plaque-local coordinates.
    eye = surface.matrix_world.inverted() @ camera.matrix_world.translation
    depth = (-3.65 - eye.y) / (y - eye.y)
    if not 0 < depth < 1:
        return []
    cuts = []
    for slope in (-.049/.11, .049/.11):
        for x in (-width/2, width/2):
            edge_z = 5.10 + slope * (eye.x * (1-depth) + x * depth)
            min_z = (edge_z - eye.z * (1-depth)) / depth
            cuts.append(round((.5 - (min_z-z)/height)*100, 1))
    a, right, left, b = cuts
    if max(right, left) <= 0:
        return []
    apex = (left-a) / (left-b+right-a)
    return [left, round(100*apex, 1), round(left+(b-left)*apex, 1), right]


def track(film, owner):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'art/opening' / (film + '.blend')), use_scripts=False)
    scene = bpy.context.scene
    camera = scene.camera
    width, height = scene.render.resolution_x, scene.render.resolution_y
    assert scene.render.fps == 24 and scene.render.resolution_percentage == 100
    # The garage uses the original gable plaque. The tower and campus signs
    # animate independently, including the small overshoot as they unfold.
    surface = scene.objects[owner]
    if film in ('building', 'campus'):
        w = 11.03 if film == 'building' else 10.18
        y, z, h = -.23, 0, w * .245
    else:
        w, y, z, h = 2.88, -3.35, 3.91, .81
    corners = [Vector((u*w, y, z+v*h, 1)) for u, v in [(-.5, .5), (.5, .5), (-.5, -.5)]]
    frames, masks = {}, {}
    for frame in range(scene.frame_start, scene.frame_end + 1):
        scene.frame_set(frame)
        if surface.scale.z < .02:
            continue
        projection = camera.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=width, y=height)
        transform = projection @ camera.matrix_world.inverted() @ surface.matrix_world
        p, q, r = (transform @ corner for corner in corners)
        if min(p.w, q.w, r.w) <= 0:
            continue
        if max(t.y / t.w for t in (p, q, r)) < -1 or min(t.y / t.w for t in (p, q, r)) > 1:
            continue
        # The roof hides the plaque while the camera is nearly overhead.
        if film.startswith('founding') and frame < 47:
            continue
        # A planar perspective transform is linear in homogeneous coordinates.
        # Store only its three columns, normalised to a unit input rectangle.
        def raster(v):
            return ((v.x+v.w)*width/(2*p.w), (v.w-v.y)*height/(2*p.w), v.w/p.w)
        x, yy, _ = raster(p)
        a, b, g = raster(q-p)
        c, d, k = raster(r-p)
        frames[frame-1] = [*(round(n, 2) for n in [a,b,c,d,x,yy]), round(g, 6), round(k, 6)]
        if owner == garage:
            cuts = eaves(camera, surface, w, y, z, h)
            if cuts:
                masks[frame-1] = cuts
    start = min(frames)
    return dict(start=start, width=width, height=height, masks=masks,
                frames=[frames[i] for i in range(start, max(frames)+1)])


garage = '404 • First office'
movies = [('founding', garage), ('founding-portrait', garage), ('house', garage),
          ('building', 'Unveiling • AI LAB HQ'), ('campus', 'Unveiling • AI LAB CAMPUS')]
tracks = {name: track(name, owner) for name, owner in movies}
(ROOT / 'src/intro/signTracks.json').write_text(json.dumps(tracks, separators=(',', ':')) + '\n')
