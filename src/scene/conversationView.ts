import * as THREE from "three";
import type { Employee } from "../store/gameStore";
import type { ModelPortrait } from "../data/founderLooks";
import { OfficeObjects } from "./officeObjects";
import { employeeModel } from "./employeeModel";
import { demeanor, type Demeanor } from "./employeeActing";

// A local performance for the check-in. The office simulation stays paused.
export function conversationView(canvas: HTMLCanvasElement, id: string, portrait?: ModelPortrait) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(512, 512, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const assets = new OfficeObjects();
  const scene = new THREE.Scene();
  const room = new THREE.Group();
  const actor = employeeModel(assets, room, id, portrait);
  const camera = new THREE.PerspectiveCamera(22,1,.035,8);
  camera.position.set(0,1.662*actor.height,1.26*actor.height);
  camera.lookAt(0,1.618*actor.height,.055);
  const key = new THREE.DirectionalLight(0xfff1e7, 2.25);
  const rim = new THREE.DirectionalLight(0xffe1bb, 3.2);
  key.position.set(-4, 3, 5);
  rim.position.set(4, 2, -3);
  scene.add(room, key, rim, new THREE.HemisphereLight(0xfffaff, 0xb7ada6, 1.43));
  room.rotation.y = -.19;
  let mood: Demeanor;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const start = performance.now();
  let last = -Infinity;
  function draw(now: number) {
    if (now - last < 1000 / 30) return;
    last = now;
    const t = motion.matches ? 0 : (now - start) / 1000;
    actor.pose(motion.matches ? "desk" : "meeting", t, 0, 1, false, false, mood.tired,
      1, true, { demeanor: mood, yaw: .19, pitch: 0 });
    renderer.render(scene, camera);
  }
  function refresh() {
    last = -Infinity;
    draw(performance.now());
    renderer.setAnimationLoop(motion.matches ? null : draw);
  }
  motion.addEventListener("change", refresh);
  return {
    update(person: Employee, day: number) {
      mood = demeanor(person, day);
      assets.onTextureReady=refresh;
      refresh();
    },
    dispose() {
      motion.removeEventListener("change", refresh);
      renderer.setAnimationLoop(null);
      assets.dispose(room);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
