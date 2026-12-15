import { MathUtils, type Bone } from "three";
import { identitySeed } from "../data/employeeIdentity";
import type { Features } from "../data/portraitFeatures";
import type { Employee } from "../store/gameStore";
import { personality } from "../store/teamStories";

const { clamp, smoothstep } = MathUtils;
export type Feeling = "calm" | "pleased" | "worried" | "tense";
export type Demeanor = {
  tired: boolean;
  feeling: Feeling;
  gesture: number;
  nod: number;
  pace: number;
};

// Keep transient emotions separate from identity so changing mood doesn't
// rebuild the office or interrupt a walk to the coffee machine.
export function demeanor(e: Employee, day: number): Demeanor {
  const style = personality(e).favorite;
  const tired = (e.life?.energy ?? 85) < 35;
  const recentWin = e.life?.memories.some(m => day-m.day < 5 && m.text.startsWith("Shipped "));
  const checkedIn = e.life?.checkIn && day-e.life.checkIn.day < 3;
  const feeling = e.career?.dispute ? "tense"
    : e.career?.request?.kind === "notice" || e.morale < 45 || (e.career?.strain ?? 0) >= 50 ? "worried"
    : recentWin || checkedIn || e.morale >= 90 ? "pleased" : "calm";
  return {
    tired, feeling,
    gesture: { coffee:1.14, game:1.04, kitchen:.95, quiet:.48, gym:.88, meeting:1.08, nap:.64, server:.71 }[style],
    nod: style==="quiet" || style==="meeting" ? 1.27 : .86,
    pace: (style==="gym" || style==="game" ? 1.09 : style==="quiet" ? .93 : 1) * (tired ? .83 : 1),
  };
}

export type Interaction = {
  lunch?: boolean;
  cycling?: boolean;
  rinsing?: boolean;
  footRest?: number;
  fixture?: "board" | "sofa" | "meeting" | "private" | "kitchen" | "lounge";
  demeanor?: Demeanor;
  // Shared by conversation partners, independent of other groups.
  cue?: number;
  pitch?: number;
  yaw?: number;
};

function pulse(t: number, start: number, duration: number) {
  const u = (t-start)/duration;
  return smoothstep(u,0,.27)*(1-smoothstep(u,.42,1));
}

export function acting(id: string, f: Features, joints: Record<string,Bone>) {
  const seed = identitySeed(id+"/motion");
  const phase = (seed%997)*.051;
  const tempo = .91+((seed>>>10)%23)*.009;
  const accent = (seed&1) ? 1 : -1;
  const restingTilt = ((seed >>> 4) % 11 - 5) * .009;
  const { lids, gaze, jaw, lip } = joints;
  const lipHeight = lip.position.y;
  const controls = [".R",".L"].map((suffix,i) => {
    const brow = joints["brow"+suffix], corner = joints["corner"+suffix];
    return { brow, corner, sign:i?1:-1, browY:brow.position.y, cornerY:corner.position.y };
  });

  function play(t: number, speaking: boolean, side: number, tired: boolean, resting: boolean,
    focused: boolean, interaction?: Interaction) {
    const mood = interaction?.demeanor;
    const tense = mood?.feeling==="tense";
    const worried = mood?.feeling==="worried";
    const happy = mood?.feeling==="pleased";
    const clock = t*tempo+phase;
    const beat = t + (interaction?.cue ?? 0);
    // Alternating, unequal sentences, with pauses for a reaction.
    const dialogue = beat*1.03+.55*Math.sin(beat*.77)+.21*Math.sin(beat*1.69);
    const turn = speaking ? smoothstep(side*Math.sin(dialogue),.03,.44) : 0;
    const listening = speaking ? smoothstep(-side*Math.sin(dialogue),.03,.4) : 0;
    const emphasis = pulse(clock%3.7,.35,1.29)+.76*pulse(clock%3.7,2.12,.86);
    const syllable = turn * (.38+.62*emphasis) *
      (.2+.8*Math.abs(Math.sin(clock*9.8)+.22*Math.sin(clock*21.4)));
    const responseTime = (dialogue+(side > 0 ? Math.PI : 0))%(2*Math.PI);
    const answer = listening * (pulse(responseTime,1.75,.86) + .38*pulse(responseTime,2.45,.65));
    const nod = answer * (mood?.nod ?? 1);
    const gesture = turn*(.19+.81*emphasis)*(mood?.gesture ?? .85)*(tired ? .58 : tense ? .8 : 1);
    const glance = pulse(clock%6.4,2.4,.94) - pulse(clock%6.4,4.8,1.23);
    const gazeShift = pulse((clock+.13)%6.4,2.4,.94)-pulse((clock+.13)%6.4,4.8,1.23);
    const blinkTime = clock%(tired ? 6.5 : 9.12);
    const blink = Math.max(pulse(blinkTime,.61,tired ? .34 : .18),pulse(blinkTime,4.21,.21),
      pulse(blinkTime,6.06,.16),seed%3===0 ? pulse(blinkTime,4.46,.17) : 0);
    const ease = resting ? .12 : tired ? .68 : tense ? .82 : 1;
    lids.scale.y = Math.max(.12,ease*(1-blink)*(1-.12*nod-.08*turn*emphasis));
    gaze.position.x = (resting ? 0 : .0029*gazeShift*accent*(focused ? .46 : 1));
    gaze.position.y = -.0015*(tired || worried ? 1 : 0) + .0007*Math.sin(clock*.94);
    const smile = tense ? -4 : worried ? -2 : resting || tired ? .15 :
      f.smile*(focused ? .32 : .74)+(happy ? 2.45 : 0)+1.65*listening+.72*emphasis;
    // Close the lips during pauses. Speech opens the jaw and rounds the lips
    // on a different rhythm from the hands.
    jaw.rotation.x = .083*syllable;
    lip.scale.y = clamp(.55+smile*.065,.32,1)+syllable*.74;
    lip.scale.x = 1-.15*syllable;
    lip.position.y = lipHeight-.0026*syllable;
    for (const { brow, corner, sign, browY, cornerY } of controls) {
      const raised = (sign===accent ? 1 : .44)*turn*emphasis;
      brow.position.y = browY+.001*((tense ? -3 : worried ? 1.2 : tired ? -2 : 0)+raised*4+nod*2);
      brow.rotation.z = sign*((tense ? .19 : worried ? -.18 : 0)-raised*.058);
      corner.position.y = cornerY+.001*(smile+sign*accent*.93*emphasis-.71*syllable);
    }
    return {
      turn, gesture, accent,
      nod: nod*.105, tilt: restingTilt + (worried ? .065 : .038)*accent*listening,
      glance: resting ? 0 : glance*accent*(speaking ? .12 : .19),
      lean: tense ? -.046 : worried ? .058 : .043*listening,
    };
  }
  return { tempo, phase, play };
}
