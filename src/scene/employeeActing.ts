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
  turnAhead?: number;
  lunch?: boolean;
  cycling?: boolean;
  rinsing?: boolean;
  coffeeElapsed?: number;
  coffeeSurface?: number;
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

// Eye offsets in millimetres. Read a few words at a time, then return to
// the beginning of the next line. With a colleague the targets are closer
// together, moving between the eyes and occasionally down to the mouth.
const reading = [[.88,.13],[.32,.11],[-.36,.09],[-1,.08],[.79,-.16],[.04,-.14],[-.68,-.17]];
const conversation = [[.31,.13],[-.23,.18],[-.04,-.42],[.24,.07],[.32,.17],[-.27,.11]];

export function acting(id: string, f: Features, joints: Record<string,Bone>) {
  const seed = identitySeed(id+"/motion");
  const phase = (seed%997)*.051;
  const tempo = .91+((seed>>>10)%23)*.009;
  const accent = (seed&1) ? 1 : -1;
  const restingTilt = ((seed >>> 4) % 11 - 5) * .009;
  const { lids, gaze, jaw, lip } = joints;
  const lipHeight = lip.position.y, lipDepth=lip.position.z, lidHeight=lids.position.y;
  const restGaze=gaze.position.clone();
  const openSmile=smoothstep(f.smile,5.65,7.7);
  const leadingSide=clamp(.64*accent+.16*f.tilt,-1,1);
  const speechRate=8.4+((seed>>>16)%29)*.086;
  const controls = [".R",".L"].map((suffix,i) => {
    const brow = joints["brow"+suffix], corner = joints["corner"+suffix];
    const cheek = joints["cheek"+suffix], temple = joints["temple"+suffix];
    return { brow, corner, cheek, temple, sign:i?1:-1, browY:brow.position.y,
      cheekX:cheek.position.x, cheekY:cheek.position.y, cheekZ:cheek.position.z,
      cornerX:corner.position.x, cornerY:corner.position.y, cornerZ:corner.position.z };
  });

  function play(t: number, speaking: boolean, side: number, tired: boolean, resting: boolean,
    focused: boolean, interaction?: Interaction, sip=0) {
    const mood = interaction?.demeanor;
    const tense = mood?.feeling==="tense";
    const worried = mood?.feeling==="worried";
    const happy = mood?.feeling==="pleased";
    const clock = t*tempo+phase;
    const beat = t + (interaction?.cue ?? 0);
    // Alternating, unequal sentences, with pauses for a reaction.
    const dialogue = beat*1.03+.55*Math.sin(beat*.77)+.21*Math.sin(beat*1.69);
    const turn = speaking ? smoothstep(side*Math.sin(dialogue),.03,.44)*(1-smoothstep(sip,.14,.57)) : 0;
    const listening = speaking ? smoothstep(-side*Math.sin(dialogue),.03,.4) : 0;
    const emphasis = pulse(clock%3.7,.35,1.29)+.76*pulse(clock%3.7,2.12,.86);
    const phrase=clock*speechRate+.47*Math.sin(clock*4.27)+.3*Math.sin(beat*7.1);
    const attentive=listening*(.44+.56*pulse(clock%4.7,1.33,1.1));
    const response = dialogue+(side > 0 ? Math.PI : 0);
    const responseTime = response%(2*Math.PI);
    const reaction=listening*pulse(responseTime,.38,2.48);
    const answer = listening * (pulse(responseTime,1.75,.86) + .38*pulse(responseTime,2.45,.65));
    const nod = answer * (mood?.nod ?? 1);
    const gesture = turn*(.19+.81*emphasis)*(mood?.gesture ?? .85)*(tired ? .58 : tense ? .8 : 1);
    // A pleased speaker sometimes starts a reply with a short chuckle.
    // Keep the jaw on the speaker's turn, with the cheeks held high across
    // successive breaths. Release the mouth before the mug reaches it.
    const warmth=tense || worried || tired || resting ? 0 : 1-smoothstep(sip,.05,.48);
    const laughTurn=happy && Math.sin(Math.floor(response/(2*Math.PI))*2.37+phase)>.22;
    const laugh=laughTurn ? warmth*turn*pulse(responseTime,Math.PI+.08,1.39) : 0;
    const chuckle=laugh ? .53+.36*Math.sin(clock*19.4+.28*Math.sin(clock*6.1)) : 0;
    const articulation=(.38+.62*emphasis)*smoothstep(Math.sin(phrase)+.28*Math.sin(phrase*2.7),-.67,1.1);
    const syllable=turn*MathUtils.lerp(articulation,chuckle,laugh);
    const rounded=turn*pulse(clock%1.83,.48,.52)*(1-laugh);
    // Fixate while listening. A short saccade leads the head into each
    // glance. Return to the other person's eyes before the head settles.
    const cycle=6.6+.7*Math.sin(phase);
    const attention=(1-.79*listening)*(focused?.32:1);
    const glance=attention*(pulse(clock%cycle,1.87,.98)-pulse(clock%cycle,4.39,1.13));
    const lookAhead=(clock+.15)%cycle;
    const gazeShift=focused ? 0 : attention*(smoothstep(lookAhead,1.87,1.93)-smoothstep(lookAhead,2.49,2.55)
      -smoothstep(lookAhead,4.39,4.46)+smoothstep(lookAhead,5.12,5.19));
    // A slightly uneven clock varies the dwell time without accumulating
    // frame state. Only the first ~50 ms of each fixation move the eyes.
    const targets=focused ? reading : conversation;
    const dwell=focused ? .38 : .77;
    const scan=clock+.14*Math.sin(1.91*clock)+.08*Math.sin(.89*clock);
    const step=Math.floor(scan/dwell);
    const from=targets[step%targets.length], to=targets[(step+1)%targets.length];
    const jump=smoothstep(scan-step*dwell,0,focused ? .047 : .058);
    const aimX=MathUtils.lerp(from[0],to[0],jump);
    const aimY=MathUtils.lerp(from[1],to[1],jump);
    // Glance down just before the pause between typing bursts. Skip
    // some pauses so experienced typists can keep reading the screen.
    const typing=t*tempo*1.63+phase;
    const pause=typing%(2*Math.PI);
    const check=focused && Math.sin(Math.floor(typing/(2*Math.PI))*2.17+phase)>-.5;
    const keys=check ? smoothstep(pause,3.85,4)*(1-smoothstep(pause,4.87,5.02)) : 0;
    const blinkTime = (clock+.14*Math.sin(.87*clock))%(tired ? 6.5 : 9.12);
    const blink = Math.max(pulse(blinkTime,.61,tired ? .34 : .18),pulse(blinkTime,4.21,.21),
      pulse(blinkTime,6.06,.16),seed%3===0 ? pulse(blinkTime,4.46,.17) : 0);
    // A small corner pull can stay closed. Only broad smiles peel the
    // upper lip up. Let a listening smile begin on one side, followed by
    // the cheek and lower lid as the other side catches up.
    const easeIn=smoothstep(Math.cos(clock*.516),-.81,.58);
    const delight=happy ? .18+.28*easeIn : 0;
    const grin=warmth*clamp(openSmile*(.13+.63*easeIn)+delight+.17*reaction+
      .37*delight*reaction+.66*laugh,0,1)*(1-.75*rounded);
    const smile=tense ? -3.4 : worried ? -1.7 : resting || tired ? .15 :
      warmth*clamp(f.smile*(focused ? .46+.19*easeIn : .65+.14*easeIn)+
        4.6*delight+.68*listening+1.55*reaction+.4*turn*emphasis+1.6*laugh+.96*grin,0,7.63);
    const follow=listening*pulse(responseTime,.51,2.42);
    const cheekLift=smoothstep(smile,0,8)*.73+.19*grin+warmth*(.1*follow+.12*laugh);
    const asymmetry=leadingSide*warmth*(.38*cheekLift+.6*turn*emphasis+
      1.12*(reaction-follow)+.3*reaction+.18*Math.sin(clock*.85));
    const ease = resting ? .12 : tired ? .68 : tense ? .82 : 1;
    // The upper eyelid travels further than the lower one. A smile raises
    // the lower lid and the cheek together. Keep the focal point steady.
    const gazeY=(focused ? -.26 : .44)+aimY-1.62*keys-(tired || worried ? 1.5 : 0)-.8*nod;
    const down=smoothstep(-gazeY,0,2);
    const squeeze=.105*cheekLift+.036*grin+.11*laugh;
    lids.scale.y = Math.max(.045,ease*(1-blink)*(1-.09*nod-.055*turn*emphasis-squeeze+.044*attentive-.064*down));
    lids.position.y=lidHeight-.0021*blink+.00079*cheekLift*(1-.44*down)-.00047*down*(1-blink);
    lids.rotation.z=.004*asymmetry*(1-blink);
    gaze.position.x=restGaze.x+(resting ? 0 : .001*(1-keys*.84)*(aimX+2.05*gazeShift*accent));
    // The parent lids already compress the vertical offset during a blink.
    gaze.position.y=restGaze.y+(resting ? 0 : .001*gazeY);
    // Close the lips during pauses. Speech opens the jaw and rounds the lips
    // on a different rhythm from the hands.
    jaw.rotation.x = .117*syllable;
    jaw.rotation.y = .014*syllable*Math.sin(phrase*.46);
    lip.scale.y = clamp(.9+smile*.022,.78,1.07)-syllable*.12-.15*grin;
    lip.scale.x = 1-.115*rounded+.021*turn*emphasis-.092*sip+.051*grin;
    // Depth scale carries the smile separately from jaw motion so the
    // shader can reveal teeth even while listening with a still jaw.
    lip.scale.z = 1+.1*grin;
    lip.position.y = lipHeight+.00142*syllable+.0028*grin;
    lip.position.z = lipDepth+.0018*rounded+.0017*sip;
    for (const { brow, corner, cheek, temple, sign, browY, cornerX, cornerY, cornerZ, cheekX, cheekY, cheekZ } of controls) {
      const sideLead=sign===accent ? 1 : .58;
      const raised = sideLead*(turn*emphasis+attentive*.47)
        +(focused && !tired && !tense ? .23+.13*Math.sin(clock*.77) : 0);
      const pull=smile+sign*asymmetry;
      const spread=pull*.43-rounded*2.4-.79*syllable;
      const lift=cheekLift+.095*sign*asymmetry;
      cheek.position.x = cheekX+sign*.00078*lift;
      cheek.position.y = cheekY+.00348*lift;
      cheek.position.z = cheekZ+.00155*lift;
      corner.position.x = cornerX+sign*spread*.001;
      corner.position.z = cornerZ-.00034*spread+.00084*rounded;
      // Small delayed movement in the strands beside the cheek.
      temple.rotation.x=.023*Math.sin(clock*1.51)+.044*nod+.029*glance;
      temple.rotation.z=sign*.012*Math.sin(clock*1.15+sign*.43)+.027*glance;
      brow.position.y = browY+.001*((tense ? -3 : worried ? 1.2 : tired ? -2 : 0)+raised*4+nod*2);
      brow.rotation.z = sign*((tense ? .19 : worried ? -.18 : 0)-raised*.058);
      corner.position.y = cornerY+.001*(pull-.62*syllable);
    }
    return {
      turn, gesture, accent,
      nod: nod*.103+turn*.033*Math.sin(clock*4.3)*emphasis-.046*laugh*chuckle, tilt: restingTilt + (worried ? .065 : .038)*accent*listening,
      glance: resting ? 0 : glance*accent*(speaking ? .12 : .19),
      lean: tense ? -.046 : worried ? .058 : .043*listening,
    };
  }
  return { tempo, phase, play };
}
