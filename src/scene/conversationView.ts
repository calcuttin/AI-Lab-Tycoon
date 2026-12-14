import * as THREE from "three";
import type { Employee } from "../store/gameStore";
import { OfficeObjects } from "./officeObjects";
import { employeeModel } from "./employeeModel";
import { demeanor, type Demeanor } from "./employeeActing";

// A local performance for the check-in. The office simulation stays paused.
export function conversationView(canvas: HTMLCanvasElement, id: string, portrait?: number) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(320, 320, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const assets = new OfficeObjects();
  const scene = new THREE.Scene();
  const room = new THREE.Group();
  const actor = employeeModel(assets, room, id, portrait);
  const camera = new THREE.OrthographicCamera(-.234, .234, .234, -.234, .1, 8);
  camera.position.set(0, 1.632 * actor.height, 3);
  const key = new THREE.DirectionalLight(0xffefe2, 2.15);
  const rim = new THREE.DirectionalLight(0xffdebc, 2.5);
  key.position.set(-3, 3, 5);
  rim.position.set(4, 2, -3);
  scene.add(room, key, rim, new THREE.HemisphereLight(0xfff8ec, 0xb7ad9c, 1.85));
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
