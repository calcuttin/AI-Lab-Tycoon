import type { hallwaySpans, Rect } from "../data/floorPlan";
import { walkGrid } from "../data/walkGrid";
import * as THREE from "three";

// Sample the furnished floor once, before the people arrive. Soft costs let a
// route begin in a chair or end on a treadmill, even in crowded carried slots.
export function officePaths(room: THREE.Group, width: number, depth: number) {
  const solids: Rect[] = room.userData.solids ?? [];
  const grid = walkGrid(width, depth, solids);
  const { rows, cols, ox, oz, unit, column, row, steps, allowed, reachable } = grid;
  if (solids.length) {
    // Arbitrary visitor targets (a colleague's side or a window) can fall
    // inside a new partition. Only use a point in this floor's public aisle network.
    room.userData.reachablePoint = (world:THREE.Vector3) => {
      const p=world.clone().sub(room.position);
      const q=grid.point(reachable(p));
      return new THREE.Vector3(q.x,p.y,q.z).add(room.position);
    };
  }
  const cost = new Uint8Array(cols * rows);
  // Prefer a nearby hall over cutting through a workstation. Furniture
  // and closed walls still take priority when the player moves a room.
  const halls: ReturnType<typeof hallwaySpans> = room.userData.halls ?? [];
  const floorCost = new Uint8Array(cols * rows);
  if (halls.length) {
    floorCost.fill(4);
    for (const [x,z,w,d,across] of halls) {
      const halfX = (across ? d : w)/2, halfZ = (across ? w : d)/2;
      for (let j=Math.max(0,row(z-halfZ)); j<=Math.min(rows-1,row(z+halfZ)); j++)
        floorCost.fill(0,j*cols+Math.max(0,column(x-halfX)),j*cols+Math.min(cols,column(x+halfX)+1));
    }
  }
  room.updateMatrixWorld(true);
  const local = room.matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  room.traverse(part => {
    if (part.userData.exterior || !(part instanceof THREE.Mesh)) return;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    bounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld).applyMatrix4(local);
    const { min, max } = bounds;
    if (min.y > 1.46 || max.y < 0.27) return;
    for (let z = Math.max(0, row(min.z - 0.2)); z <= Math.min(rows - 1, row(max.z + 0.2)); z++)
      for (let x = Math.max(0, column(min.x - 0.2)); x <= Math.min(cols - 1, column(max.x + 0.2)); x++) {
        const inside = x >= column(min.x) && x <= column(max.x) && z >= row(min.z) && z <= row(max.z);
        cost[z * cols + x] = Math.max(cost[z * cols + x], inside ? 45 : 4);
      }
  });
  return (from: THREE.Vector3, to: THREE.Vector3) => {
    const start = reachable(from), end = reachable(to);
    const dist = new Int32Array(cost.length).fill(0x7fffffff);
    const previous = new Int32Array(cost.length);
    const queue = [start];
    dist[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i];
      if (dist[here] >= dist[end]) continue;
      for (const step of steps) {
        const next = here + step;
        if (!allowed(here,next)) continue;
        const length = dist[here] + (Math.abs(step) === cols || Math.abs(step) === 1 ? 10 : 14) + 10 * cost[next] + floorCost[next];
        if (length >= dist[next]) continue;
        previous[next] = here;
        dist[next] = length;
        queue.push(next);
      }
    }
    const points = [to.clone()];
    const node = (key:number) => new THREE.Vector3((key%cols-ox)*unit,.05,(Math.floor(key/cols)-oz)*unit);
    if (solids.length) points.push(node(end));
    for (let at = end; at !== start;) {
      const last = previous[at];
      if (last !== start && at - last !== last - previous[last]) {
        points.push(new THREE.Vector3((last % cols - ox) * unit, 0.05, (Math.floor(last / cols) - oz) * unit));
      }
      at = last;
    }
    if (solids.length && start!==end) points.push(node(start));
    points.push(from.clone());
    return new THREE.CatmullRomCurve3(points.reverse(), false, "catmullrom", solids.length ? 0.04 : 0.22);
  };
}
