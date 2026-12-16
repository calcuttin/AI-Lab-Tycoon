import { Group, Vector3, type SkinnedMesh } from "three";
import { expect, it } from "vitest";
import optics from "../data/employeeEyes.json";
import { staffPortraitIds } from "../data/staffPortraits";
import { acting } from "./employeeActing";
import template from "./employeeMesh.json";
import { employeeRig } from "./employeeRig";
import { OfficeObjects } from "./officeObjects";

const portraits = [...Array.from({ length: 50 }, (_, i) => i), ...staffPortraitIds];
const corneas = template.eyePatches.filter(p => p[3] === 0);

// Blender offsets are local to the features part, after the selected outfit.
function featureStart(mesh: SkinnedMesh) {
  const { tailoring } = mesh.geometry.attributes;
  for (let i = 0; i < tailoring.count; i++)
    if (Math.round(tailoring.getW(i) * 255) === 32) return i - corneas[0][0];
  throw new Error("Missing cornea");
}

it("exports matching cornea and lid grids on each side and an eye fit for every portrait", () => {
  expect(portraits).toHaveLength(150);
  expect(optics).toHaveLength(portraits.length);
  expect(corneas).toHaveLength(2);
  for (const region of [-1, 1]) {
    const lids = template.eyePatches.filter(p => p[3] === region);
    expect(lids.map(p => p[1])).toEqual(corneas.map(p => p[1]));
  }
});

it("shows both sides of the face with front-face culling on the Blender lid grids", () => {
  const assets = new OfficeObjects(), room = new Group();
  const { mesh } = employeeRig(assets, room, "culling", 2);
  const { position } = mesh.geometry.attributes;
  const indices = mesh.geometry.index!.array;
  const start = featureStart(mesh);
  // Check actual front-facing triangles, before the lighting shader
  // smooths their normals. A reversed upper lid otherwise passes all
  // vertex contact tests, even though the renderer discards the sheet.
  for (const [offset, cols, rows, region] of template.eyePatches) {
    const first = start + offset, last = first + cols * rows;
    let facing = 0;
    for (let k = 0; k < indices.length; k += 3) {
      const a = indices[k], b = indices[k+1], c = indices[k+2];
      if (a < first || a >= last) continue;
      const abx = position.getX(b) - position.getX(a), aby = position.getY(b) - position.getY(a);
      const acx = position.getX(c) - position.getX(a), acy = position.getY(c) - position.getY(a);
      if (abx * acy > acx * aby) facing++;
    }
    // Allow for the collapsed cornea columns at the tear ducts and a
    // small number of folds where the lid wraps around its outer edge.
    expect(facing, String(region)).toBeGreaterThan((cols-1)*(rows-1)*2*(region ? .96 : .85));
  }
  assets.dispose(room);
});

it.each([0, 1, 2, 3, 4, 5])("fits both eyes and their texture coordinates on portrait sheet %i", page => {
  for (let i = page * 25; i < (page + 1) * 25; ++i) {
    const room = new Group(), assets = new OfficeObjects();
    const { mesh, features, height } = employeeRig(assets, room, "employee", portraits[i]);
    const { position, normal, tailoring, detail, hairTangent, skinIndex, skinWeight } = mesh.geometry.attributes;
    const start = featureStart(mesh), label = String(portraits[i]);
    // Each horizontal band must remain above the band beneath it
    // after fitting thick and low brows to the forehead.
    const levels = new Map<number, number>();
    let folds = 0;
    for (let v = 0; v < start; v++) {
      if (tailoring.getZ(v) !== 1 || position.getZ(v) < .07) continue;
      const level = detail.getY(v) / 16;
      if (level < 1 || level > 53) continue;
      const x = detail.getX(v);
      const y = position.getY(v);
      if (y <= (levels.get(x) ?? 0)) folds++;
      levels.set(x, y);
    }
    expect(levels.size, label).toBeGreaterThan(24);
    expect(folds, label).toBe(0);
    const fit = optics[i];
    expect(fit.iris, label).toMatch(/^#[0-9a-f]{6}$/i);
    expect(features.eyeFit, label).toEqual(fit);
    expect(fit.arch, label).toHaveLength(2);
    expect(fit.flare, label).toHaveLength(2);
    expect(fit.arch.every(x => x >= .6 && x <= 2.95), label).toBe(true);
    expect(fit.flare.every(x => x >= -.1 && x <= .33), label).toBe(true);
    const eyes = corneas.map(([offset, cols, rows]) => {
      const first = start + offset, last = first + cols - 1;
      const center = first + Math.floor(cols / 2);
      return {
        width: Math.abs(position.getX(last) - position.getX(first)),
        opening: position.getY(center + cols * (rows - 1)) - position.getY(center),
        lift: position.getY(last) - position.getY(first),
      };
    });
    // The measured differences between the two eyes must survive fitting
    // and cannot be supplied by simply mirroring one fitted eye.
    const [left, right] = eyes;
    for (const key of ["width", "opening"] as const) {
      const relative = (right[key] - left[key]) / (right[key] + left[key]);
      const mean = key === "width" ? features.eyes : features.aperture;
      expect(relative * mean, label).toBeCloseTo(fit[key], 3);
    }
    // Opening also scales the sculpt's 2.25 mm rise from the inside corner
    // to the outside. Lift is measured per 30 mm across a 32.5 mm eye.
    const rise = (right.lift - left.lift) * 500 / height;
    expect(rise, label).toBeCloseTo(2.25 * fit.opening + 32.5 / 30 * fit.lift, 3);
    expect(eyes.every(e => e.opening > .005 && e.width > .02 && Math.abs(e.lift) < .01), label).toBe(true);

    const lid = mesh.skeleton.bones.findIndex(b => b.name === "lids");
    const head = mesh.skeleton.bones.findIndex(b => b.name === "head");
    let invalid = 0;
    for (const [offset, cols, rows, region] of template.eyePatches) {
      const center = start + offset + Math.floor(cols * rows / 2);
      for (let k = 0; k < cols * rows; k++) {
        const v = start + offset + k, row = Math.floor(k / cols) / (rows - 1);
        const finish = Math.round(tailoring.getW(v) * 255);
        if (region === 0) {
          // Iris coordinates must stay round in the fitted eye, to within
          // half a 1/16 mm step of the packed texture coordinates.
          const x = (position.getX(v) - position.getX(center)) * 1000 / height;
          const y = (position.getY(v) - position.getY(center)) * 1000 / height;
          if (finish !== 32 || skinIndex.getX(v) !== lid || skinWeight.getX(v) !== 1 ||
              Math.abs(detail.getX(v) / 16 - x) > .032 || Math.abs(detail.getY(v) / 16 - y) > .032 ||
              hairTangent.getZ(v) !== Math.sign(position.getX(v)) ||
              Math.abs(hairTangent.getY(v) - (2 * row - 1)) > .004) invalid++;
        } else {
          const upper = region === 1, h = upper ? row : 1 - row;
          // A missing projection can leave a dark seam or a NaN at the
          // flexible lid's junction with the fitted skull.
          if (h === 1 && !(normal.getZ(v) > 0 &&
              Math.abs(Math.hypot(normal.getX(v), normal.getY(v), normal.getZ(v)) - 1) < .001)) invalid++;
          if (finish !== (upper ? 16 : 17) || Math.round(tailoring.getX(v) * 255) !== i % 25 + 1 ||
              (h === 0 && skinIndex.getX(v) !== lid) || (h === 1 && skinIndex.getX(v) !== head) ||
              detail.getY(v) !== Math.round(region * h * 7 * 16)) invalid++;
        }
      }
    }
    expect(invalid, label).toBe(0);
    assets.dispose(room);
  }
});

it("keeps both moving lid margins on the corneas through a blink", () => {
  for (const i of [0, 37, 50, 83, 107, 149]) {
    const room = new Group(), assets = new OfficeObjects();
    const id = String(portraits[i]);
    const { mesh, features, joints } = employeeRig(assets, room, id, portraits[i]);
    const { play } = acting(id, features, joints);
    const { detail, hairTangent } = mesh.geometry.attributes;
    const start = featureStart(mesh);
    const a = new Vector3(), b = new Vector3();
    const phases = new Set<string>();
    let gap = 0, arcError = 0;
    for (let frame = 0; frame < 600 && phases.size < 3; frame++) {
      play(frame / 60, false, 1, false, false, true);
      const aperture = joints.lids.scale.y;
      const phase = aperture > .85 ? "open" : aperture < .06 ? "closed" :
        aperture > .25 && aperture < .75 ? "half" : undefined;
      if (!phase || phases.has(phase)) continue;
      phases.add(phase);
      room.updateMatrixWorld();
      for (const region of [-1, 1]) {
        const lids = template.eyePatches.filter(p => p[3] === region);
        corneas.forEach(([offset, cols, rows], side) => {
          const [lid, , lidRows] = lids[side];
          for (let col = 0; col < cols; col++) {
            const eye = start + offset + col + (region === 1 ? (rows - 1) * cols : 0);
            const edge = start + lid + col + (region === 1 ? 0 : (lidRows - 1) * cols);
            mesh.getVertexPosition(eye, a);
            mesh.getVertexPosition(edge, b);
            gap = Math.max(gap, a.distanceTo(b));
            // The shader bends the two margins along the same arc. Recover
            // quarter-millimetre positions from the signed corner marker.
            const x = Math.round(hairTangent.getX(eye) * 65);
            arcError = Math.max(arcError, Math.abs(x - (Math.abs(detail.getX(edge)) / 4 - 140)));
          }
        });
      }
    }
    expect(phases.size, id).toBe(3);
    expect(arcError, id).toBe(0);
    expect(gap, id).toBeLessThan(1e-7);
    assets.dispose(room);
  }
});

it("holds reading fixations, follows keyboard glances with the lids and settles on a listener", () => {
  const room = new Group(), assets = new OfficeObjects();
  const { features, joints } = employeeRig(assets, room, "reader", 18);
  const { gaze, lids } = joints;
  const { play } = acting("reader", features, joints);
  const origin = gaze.position.clone();
  const sample = (t: number, reading: boolean) => {
    const { turn } = play(t, !reading, 1, false, false, reading);
    return {
      x: (gaze.position.x - origin.x) * 1000,
      y: (gaze.position.y - origin.y) * 1000,
      aperture: lids.scale.y, lid: lids.position.y, turn,
    };
  };
  const frames = Array.from({ length: 1440 }, (_, i) => sample(i / 120, true));
  const screen = frames.filter(f => f.y > -.6 && f.aperture > .85);
  const keys = frames.filter(f => f.y < -1.65 && f.aperture > .8);
  expect(screen.length).toBeGreaterThan(900);
  expect(keys.length).toBeGreaterThan(40);
  expect(Math.max(...keys.map(f => f.lid))).toBeLessThan(Math.min(...screen.map(f => f.lid)));
  expect(Math.max(...keys.map(f => f.aperture))).toBeLessThan(Math.max(...screen.map(f => f.aperture)));

  // Rapid movements are separated by unequal intervals of stillness.
  const holds: number[] = [];
  let still = 0, peak = 0;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    peak = Math.max(peak, distance);
    if (distance < .001) still++;
    else {
      if (still > 12) holds.push(still);
      still = 0;
    }
  }
  expect(peak).toBeGreaterThan(.2);
  expect(peak).toBeLessThan(.85);
  expect(holds.length).toBeGreaterThan(18);
  expect(Math.max(...holds) - Math.min(...holds)).toBeGreaterThan(8);

  // Both people can pause between turns. Measure eye contact when the
  // other side is actually speaking, excluding those shared pauses.
  const listening = frames.flatMap((_, i) => {
    const partner = play(i / 120, true, -1, false, false, false);
    return partner.turn > .98 ? [sample(i / 120, false)] : [];
  });
  expect(listening.length).toBeGreaterThan(300);
  expect(Math.max(...listening.map(f => Math.abs(f.x)))).toBeLessThan(1);
  expect(Math.max(...listening.map(f => f.x)) - Math.min(...listening.map(f => f.x))).toBeGreaterThan(.5);
  // Restoring a saved clock or skipping frames must reproduce the pose.
  for (const i of [927, 12, 362, 0]) expect(sample(i / 120, true)).toEqual(frames[i]);
  assets.dispose(room);
});
