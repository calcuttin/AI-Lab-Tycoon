import { Group } from "three";
import { expect, it } from "vitest";
import { acting, type Feeling } from "./employeeActing";
import { employeeRig } from "./employeeRig";
import { OfficeObjects } from "./officeObjects";

function actor(portrait: number) {
  const assets = new OfficeObjects(), room = new Group();
  const id = "study-" + portrait;
  const { features, joints } = employeeRig(assets, room, id, portrait);
  const { play } = acting(id, features, joints);
  const { lip, lids, jaw } = joints;
  const rest = Object.fromEntries(Object.entries(joints).map(([key, bone]) => [key, bone.position.y]));
  const lift = (name: string) => (joints[name].position.y - rest[name]) * 1000;
  function sample(t: number, feeling: Feeling, side = 0, sip = 0) {
    const { turn } = play(t, !!side, side, false, false, !side, {
      demeanor: { tired: false, feeling, gesture: 1, pace: 1, nod: 1 },
    }, sip);
    return {
      turn, jaw: jaw.rotation.x, opening: lift("lip"), grin: (lip.scale.z - 1) * 10,
      eyes: lids.scale.y, cheek: lift("cheek.L"), corner: lift("corner.L"),
      asymmetry: lift("corner.L") - lift("corner.R"),
    };
  }
  return { sample, dispose: () => assets.dispose(room) };
}

it("keeps the portrait's restrained smile, partial smile and broad grin distinct at the desk", () => {
  const [taylor, casey, avery] = [1, 3, 6].map(portrait => {
    const person = actor(portrait);
    const pose = person.sample(2.4, "calm");
    person.dispose();
    return pose;
  });
  expect(taylor.grin).toBe(0);
  expect(casey.grin).toBeGreaterThan(taylor.grin);
  expect(avery.grin).toBeGreaterThan(casey.grin);
  expect(avery.opening).toBeGreaterThan(casey.opening);
  expect(avery.cheek).toBeGreaterThan(taylor.cheek);
  expect(avery.eyes).toBeLessThan(taylor.eyes);
  expect(avery.jaw).toBe(0);
});

it("reacts with a smile while listening and saves chuckles for the speaker's turn", () => {
  const person = actor(1);
  let listening = 0, chuckling = 0, bias = 0, overlap = 0;
  for (let i = 0; i < 1800; ++i) {
    const t = i / 60;
    const face = person.sample(t, "pleased", 1);
    const partner = person.sample(t, "pleased", -1);
    if (partner.turn > .98 && face.grin > .57) {
      listening++;
      bias = Math.max(bias, Math.abs(face.asymmetry));
    }
    if (face.jaw && partner.jaw) overlap++;
    if (face.turn > .9 && face.jaw > .07 && face.grin > .77 &&
        face.cheek > 2.5 && face.eyes > .45 && face.eyes < .8) chuckling++;
  }
  expect(listening).toBeGreaterThan(10);
  expect(bias).toBeGreaterThan(.4);
  expect(chuckling).toBeGreaterThan(5);
  expect(overlap).toBe(0);
  person.dispose();
});

it("relaxes a grin before a sip and restores the same pose after a change of mood", () => {
  const person = actor(6);
  const pleased = person.sample(2.4, "pleased", 1);
  expect(pleased.grin).toBeGreaterThan(0);
  for (const mood of ["worried", "tense"] as const) {
    const subdued = person.sample(2.4, mood, 1);
    expect(subdued.grin).toBe(0);
    expect(subdued.corner).toBeLessThan(pleased.corner);
    expect(subdued.cheek).toBeLessThan(pleased.cheek);
  }
  for (const sip of [.6, 1]) {
    const drinking = person.sample(2.4, "pleased", 1, sip);
    expect(drinking).toMatchObject({ grin: 0, jaw: 0, opening: 0 });
  }
  expect(person.sample(2.4, "pleased", 1)).toEqual(pleased);
  person.dispose();
});
