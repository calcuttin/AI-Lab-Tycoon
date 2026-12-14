import * as THREE from "three";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

import { identitySeed } from "../data/employeeIdentity";

type Staff = OfficeSceneData["employees"];
export function deskZones(staff: Staff, slotCount: number) {
  const zones = Array.from({ length: slotCount }, () => [] as Staff);
  staff.forEach((person, i) => zones[i % slotCount].push(person));
  return zones;
}

export function personalDesk(o: OfficeObjects, desk: THREE.Group, person: Staff[number], standing: boolean, dual: boolean) {
  const key = identitySeed(person.id);
  const y = standing ? 1.16 : 0.86;
  const color = ["#f29b36", "#46a9b4", "#df6455", "#8c78bb"][key % 4];
  const decor = o.group(desk, dual ? -0.28 : 0, dual ? 0.32 : 0);
  if (dual) {
    decor.scale.set(0.8, 0.78, 0.8);
    decor.position.y = y * 0.22;
  }
  o.box(decor, 0.6, y + 0.047, -0.11, 0.25, 0.085, 0.22, color);
  if (key % 2) {
    o.cylinder(decor, 0.6, y + 0.15, -0.11, 0.11, 0.08, 0.13, "#f5dbaf");
    o.sphere(decor, 0.6, y + 0.25, -0.11, 0.12, "#6fa549").scale.y = 1.3;
  } else {
    o.box(decor, 0.6, y + 0.16, -0.11, 0.23, 0.25, 0.06, "#394758");
    o.box(decor, 0.6, y + 0.17, -0.07, 0.172, 0.17, 0.02, "#ffd784");
  }
  if (person.working) {
    const strip = o.box(desk, 0, y - 0.06, 0.426, 1.52, 0.038, 0.02, "#9cf6da");
    strip.material = o.glow("#60ffcb");
  }
}

// Batch the opaque, repeated primitives. The originals remain on the picking
// layer with their parent transforms, so individual slots are still selectable.
export function batchOffice(room: THREE.Group) {
  room.updateMatrixWorld(true);
  const buckets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]>();
  room.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)
      || node.userData.unbatched || node.material.map || node.material.transparent || node.material.emissive.getHex() !== 0
      || !node.castShadow) return;
    const { geometry, material } = node;
    const shape = geometry instanceof THREE.BoxGeometry ? "box" :
      geometry instanceof THREE.SphereGeometry ? "ball" : geometry.uuid;
    const key = shape + "/" + material.roughness + "/" + material.metalness;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(node);
  });
  const groups: { batch: THREE.InstancedMesh; moving: { mesh: THREE.Mesh; index: number; scale: THREE.Vector3 }[] }[] = [];
  const matrix = new THREE.Matrix4();
  for (const meshes of buckets.values()) {
    if (meshes.length < 3) continue;
    const { geometry, material } = meshes[0];
    const box = geometry instanceof THREE.BoxGeometry;
    const ball = geometry instanceof THREE.SphereGeometry;
    const shape = box ? new THREE.BoxGeometry() : ball ? new THREE.SphereGeometry(1, 12, 8) : geometry;
    const mat = material.clone();
    mat.color.set("#ffffff");
    const batch = new THREE.InstancedMesh(shape, mat, meshes.length);
    batch.castShadow = batch.receiveShadow = true;
    const moving = [];
    for (const [index, mesh] of meshes.entries()) {
      const scale = new THREE.Vector3(1, 1, 1);
      if (mesh.geometry instanceof THREE.BoxGeometry) {
        const { width, height, depth } = mesh.geometry.parameters;
        scale.set(width, height, depth);
      } else if (mesh.geometry instanceof THREE.SphereGeometry) scale.setScalar(mesh.geometry.parameters.radius);
      batch.setMatrixAt(index, matrix.copy(mesh.matrixWorld).scale(scale));
      batch.setColorAt(index, mesh.material.color);
      mesh.layers.set(1);
      let part: THREE.Object3D | null = mesh;
      while (part && !part.userData.moving) part = part.parent;
      if (part) moving.push({ mesh, index, scale });
    }
    room.add(batch);
    if (moving.length) {
      batch.frustumCulled = false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      groups.push({ batch, moving });
    }
  }
  return () => {
    room.updateMatrixWorld();
    for (const { batch, moving } of groups) {
      for (const { mesh, index, scale } of moving) batch.setMatrixAt(index, matrix.copy(mesh.matrixWorld).scale(scale));
      batch.instanceMatrix.needsUpdate = true;
    }
  };
}
