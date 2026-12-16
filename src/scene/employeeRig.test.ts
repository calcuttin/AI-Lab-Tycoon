import { CanvasTexture, Group, Mesh, Quaternion, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { OfficeObjects } from "./officeObjects";
import { employeeModel } from "./employeeModel";
import type { Employee } from "../store/gameStore";
import { portraitFeatures } from "../data/portraitFeatures";
import { demeanor, type Feeling } from "./employeeActing";
import { stageTeam } from "./routines";
import { staffPortraitIds } from "../data/staffPortraits";
import type { ModelPortrait } from "../data/founderLooks";
import { appearance } from "../data/employeeIdentity";

const origin = new Vector3();
function build(id: string, tile?: ModelPortrait) {
  const assets = new OfficeObjects();
  const room = new Group();
  const actor = employeeModel(assets, room, id, tile);
  const joint = (name: string) => actor.mesh.skeleton.getBoneByName(name)!;
  const position = (name: string) => joint(name).getWorldPosition(new Vector3());
  return { ...actor, room, joint, position, dispose: () => assets.dispose(room) };
}

function checkReach(actor: ReturnType<typeof build>){
  const cup=actor.mesh.getObjectByName("Employee mug")!;
  for(const elapsed of [0,.55,.7]){
    actor.pose("coffee",3+elapsed,0,-1,false,false,false,1,true,
      {coffeeElapsed:elapsed,coffeeSurface:.95,cue:1});
    const pos=cup.getWorldPosition(new Vector3());
    expect(pos.distanceTo(new Vector3(-.015,.95+.072*.77,.421))).toBeLessThan(.001);
  }
}

// Comparing all 50 fitted meshes for uniqueness takes about 10s on a hosted
// runner. Keep this budget local to the one assertion spanning the full set.
it("fits each portrait to a single weighted, fully indexed character mesh", { timeout: 30_000 }, () => {
  const styles = new Set<number>();
  const faceShapes = new Set<string>();
  for (let tile=0; tile<50; tile++) {
    const actor = build("same-id", tile);
    const { geometry, skeleton } = actor.mesh;
    styles.add(geometry.attributes.position.count);
    const indices = geometry.index!.array;
    const { position, skinIndex, skinWeight, color } = geometry.attributes;
    // Restrict the signature to the bare face. Exclude glasses, hair, skin
    // colors and outfit, and remove the vertical scale of the person.
    const face: string[] = [];
    for (let v = 0; v < position.count; v++) {
      const bone = skeleton.bones[skinIndex.getX(v)].name;
      const y = position.getY(v) / actor.height;
      if (bone !== "head" || y < .665 || y > .72 || position.getZ(v) < .1 || Math.abs(position.getX(v)) > .03) continue;
      face.push(position.getX(v).toFixed(4), y.toFixed(4), position.getZ(v).toFixed(4));
    }
    faceShapes.add(face.join(","));
    expect(indices.every(i => i < position.count)).toBe(true);
    expect(skinIndex.array.every(i => i < skeleton.bones.length)).toBe(true);
    expect(position.array.every(Number.isFinite)).toBe(true);
    expect(color.array.every(Number.isFinite)).toBe(true);
    let error = 0;
    for (let i=0; i<skinWeight.count; i++)
      error = Math.max(error, Math.abs(1-skinWeight.getX(i)-skinWeight.getY(i)));
    expect(error).toBeLessThan(1e-6);
    actor.pose("desk", 1, 0, 1, false, false, false);
    actor.room.updateMatrixWorld();
    const eyeHeight = actor.position("lids").y;
    expect(eyeHeight).toBeGreaterThan(1.44);
    expect(eyeHeight).toBeLessThan(1.82);
    checkReach(actor);
    actor.dispose();
  }
  expect(faceShapes.size).toBe(50);
  expect(styles.size).toBeGreaterThan(12);
});

it.each(staffPortraitIds)("builds an articulated founder in the typing pose for %s", photo => {
  const actor = build("founder", photo);
  try {
    actor.pose("desk", 2, 1, 1, true, false, false);
    actor.room.updateMatrixWorld();
    expect(actor.position("fingers.L").y).toBeCloseTo(.91, 0);
    expect(actor.mesh.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
    expect(actor.mesh.geometry.attributes.color.array.every(Number.isFinite)).toBe(true);
    checkReach(actor);
  } finally {
    actor.dispose();
  }
});

it("supports original save identities, including hats, without loading portrait textures", () => {
  const cuts = new Set<number>();
  for (const i of [0,4,7,15]) {
    const id = "legacy-"+i+"-employee";
    const { cut } = appearance(id);
    cuts.add(cut);
    const actor = build(id);
    expect(actor.mesh.material.map).toBeNull();
    const release = vi.spyOn(actor.mesh.skeleton,"dispose");
    actor.dispose();
    expect(release).toHaveBeenCalledOnce();
  }
  expect(cuts.size).toBe(4);
});

it("keeps the typing pose near the keyboard and bends both knees when sitting", () => {
  const actor = build("engineer",2);
  for (const sitting of [0,1]) {
    actor.pose("desk",2,sitting,1,true,false,false);
    actor.room.updateMatrixWorld();
    for (const side of [".L",".R"]) {
      const fingers = actor.position("fingers"+side);
      expect(fingers.z).toBeGreaterThan(.43);
      expect(fingers.z).toBeLessThan(.62);
      expect(Math.abs(fingers.y - (sitting ? .91 : 1.16))).toBeLessThan(.10);
      expect(actor.position("foot"+side).y).toBeCloseTo(.08,1);
      if (sitting) expect(actor.joint("calf"+side).rotation.x).toBeGreaterThan(.8);
    }
  }
  actor.dispose();
});

it.each([false,true])("aims the display target at the active workstation (standing=%s)", standing => {
  const assets = new OfficeObjects(), room = new Group();
  vi.spyOn(assets, "texture").mockImplementation(() => new CanvasTexture(document.createElement("canvas")));
  const desk = assets.desk(room, 2, -1, 0, false, standing).group;
  desk.rotation.y = Math.PI / 2;
  desk.scale.setScalar(.83);
  const panel = desk.children.find(child => child instanceof Mesh && child.material === assets.animatedScreens[0])!;
  const seats = new Map([["worker", { desk, standing, working: true }]]);
  const team = stageTeam(assets, room, 12, 10, seats, new Map());
  team.tick(2);
  const actor = team.actors.get("worker")!;
  // The shader reads the last entry in the skeleton texture for each employee.
  const target = actor.mesh.skeleton.bones.at(-1)!;
  expect(target.name).toBe("displayTarget");
  const point = desk.worldToLocal(target.getWorldPosition(new Vector3()));
  expect(point.x).toBeCloseTo(panel.position.x, 4);
  expect(point.y).toBeCloseTo(panel.position.y, 4);
  // The luminous panel sits 35 mm forward of the monitor housing.
  expect(Math.abs(point.z - panel.position.z)).toBeLessThan(.04);
  const sitting = standing ? 0 : 1;
  actor.pose("desk", 3, sitting, 1, false, false, false);
  expect(target.position.length()).toBe(0);
  actor.pose("desk", 4, sitting, 1, true, false, false);
  actor.pose("coffee", 5, 0, 1, true, false, false);
  expect(target.position.length()).toBe(0);
  assets.dispose(room);
});

it("advances stride by distance and keeps the same pose during a pause", () => {
  const actor = build("runner",3);
  function step(z: number, t: number) {
    actor.group.position.z = z;
    actor.pose("walk",t,0,1,false,true,false);
    actor.room.updateMatrixWorld();
    return actor.position("foot.L").sub(actor.position("foot.R")).z;
  }
  const start = step(0,0);
  expect(step(0,1)).toBeCloseTo(start);
  const next = step(.63,1.5);
  expect(next * start).toBeLessThan(0);
  const pose = actor.position("hand.L");
  expect(step(.63,1.5)).toBe(next);
  expect(actor.position("hand.L").distanceTo(pose)).toBeLessThan(1e-8);
  actor.dispose();
});

it("keeps the coffee upright while gesturing and raises it to sip", () => {
  const actor = build("coach",8);
  const prop = actor.joint("hand.L").children.find(o => o instanceof Group)!;
  const up = new Vector3(0,1,0);
  let high=0, low=2;
  for (let i=0;i<=120;i++) {
    actor.pose("coffee",i/10,0,1,false,false,false,1,false);
    actor.room.updateMatrixWorld();
    const direction = up.clone().applyQuaternion(prop.getWorldQuaternion(new Quaternion()));
    expect(direction.dot(up)).toBeGreaterThan(.92);
    const y = prop.getWorldPosition(origin).y;
    high=Math.max(high,y);
    low=Math.min(low,y);
  }
  expect(high-low).toBeGreaterThan(.25);
  actor.dispose();
});

const teammate: Employee = {
  id: "river", name: "River", role: "designer", salary: 3000, morale: 73, traits: [],
  skills: { research: 2, development: 3, creativity: 5, management: 1 },
};

it("preserves a portrait across roles and supplies stable features for older saves", () => {
  expect(portraitFeatures("river", 18)).toEqual(portraitFeatures("alex", 18));
  expect(portraitFeatures("river")).toEqual(portraitFeatures("river"));
  expect(portraitFeatures("river")).not.toEqual(portraitFeatures("alex"));
  const river = build("river", 18), alex = build("alex", 18);
  const cheekWidth = (actor: typeof river) => {
    const pos = actor.mesh.geometry.attributes.position;
    let width = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) / actor.height - .69) < .005 && pos.getZ(i) > .09)
        width = Math.max(width, pos.getX(i));
    }
    return width;
  };
  expect(cheekWidth(river)).not.toBe(cheekWidth(alex));
  river.dispose();
  alex.dispose();
});

it("reflects recent launches, exhaustion and conflict without changing identity", () => {
  const life = { energy: 30, launches: 1, bonds: {}, memories: [{ day: 2, text: "Shipped Luma" }] };
  const tired = { ...teammate, life };
  expect(demeanor(tired, 4)).toMatchObject({ feeling: "pleased", tired: true });
  expect(demeanor(tired, 4).pace).toBeLessThan(demeanor(teammate, 4).pace);
  expect(demeanor(tired, 8).feeling).toBe("calm");
  expect(demeanor({ ...tired, career: { dispute: "alex" } }, 4).feeling).toBe("tense");
  expect(demeanor({ ...teammate, morale: 28 }, 4).feeling).toBe("worried");

  const actor = build(teammate.id, 3);
  function expression(feeling: Feeling) {
    actor.pose("desk", 2, 1, 1, false, false, false, 1, false,
      { demeanor: { ...demeanor(teammate, 4), feeling } });
    return { mouth: actor.joint("corner.L").position.y, brow: actor.joint("brow.L").rotation.z,
      cheek:actor.joint("cheek.L").position.y, lid:actor.joint("lids").scale.y };
  }
  const smile = expression("pleased");
  expect(expression("worried").mouth).toBeLessThan(smile.mouth);
  expect(expression("worried").cheek).toBeLessThan(smile.cheek);
  expect(expression("worried").lid).toBeGreaterThan(smile.lid);
  expect(expression("worried").brow * expression("tense").brow).toBeLessThan(0);
  expect(expression("pleased")).toEqual(smile);
  actor.dispose();
});

it("waits for the guest, turns the chair and coordinates voices and eye lines", () => {
  const room = new Group();
  const assets = new OfficeObjects();
  const chair = new Group();
  const seats = new Map(["host", "guest"].map((id, i) => [id, {
    desk: assets.group(room, i ? 2 : -2, 0), chair: i ? undefined : chair,
    standing: false, working: true, portrait: i ? 3 : 2,
  }]));
  const team = stageTeam(assets, room, 10, 8, seats, new Map());
  team.plan([{ kind: "pair", ids: ["host", "guest"], title: "", line: "" }]);
  const host = team.actors.get("host")!, guest = team.actors.get("guest")!;
  const jaw = (actor: typeof host) => actor.mesh.skeleton.getBoneByName("jaw")!.rotation.x;
  team.tick(.27);
  const partial = Math.abs(chair.rotation.y);
  expect(partial).toBeGreaterThan(0);
  team.tick(.9);
  expect(Math.abs(chair.rotation.y)).toBeGreaterThan(partial);
  expect(jaw(host)).toBe(0);
  const speakers = new Set<string>();
  for (let i=0; i<150; i++) {
    team.tick(9+i/10);
    expect(jaw(host) * jaw(guest)).toBe(0);
    if (jaw(host)) speakers.add("host");
    if (jaw(guest)) speakers.add("guest");
    expect(host.head.rotation.x).toBeLessThan(guest.head.rotation.x);
  }
  expect(speakers.size).toBe(2);
  team.plan([]);
  team.tick(25);
  expect(chair.rotation.y).toBeCloseTo(0);
  assets.dispose(room);
});

it("brings the mug rim to the lips of different body shapes, even when turning",()=>{
  for(const portrait of [0,3,6,13,19,28,40,"staff-14"] as const){
    const actor=build("demo",portrait);
    const prop=actor.joint("hand.L").children.find(child=>child instanceof Group)!;
    const cup=prop.children[0];
    let contact=false;
    for(let frame=0;frame<225;frame++){
      actor.pose("coffee",frame/15,0,1,false,false,false,1,true,{yaw:.23,pitch:.08});
      actor.room.updateMatrixWorld();
      if(prop.getWorldQuaternion(new Quaternion()).w<.983){
        const rim=cup.localToWorld(new Vector3(0,.078,-.059));
        expect(rim.distanceTo(actor.position("lip"))).toBeLessThan(.008);
        contact=true;
      }
    }
    expect(contact).toBe(true);
    actor.dispose();
  }
});

it("moves individual fingers during a typing burst and freezes the gait on a ride",()=>{
  const actor=build("desk",16);
  let tapping=false;
  for(let i=0;i<35;i++){
    actor.pose("desk",i/15,1,1,true,false,false);
    tapping ||= Math.abs(actor.joint("digit2.L").rotation.z-actor.joint("digit3.L").rotation.z)>.08;
  }
  expect(tapping).toBe(true);
  actor.pose("walk",3,0,1,false,true,false,0);
  const before=actor.distance;
  actor.group.position.set(21,5,12);
  actor.pose("walk",5,1,1,false,true,false,0);
  expect(actor.distance).toBe(before);
  actor.dispose();
});
