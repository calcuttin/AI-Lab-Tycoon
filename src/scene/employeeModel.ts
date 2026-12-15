import type { ModelPortrait } from "../data/founderLooks";
import * as THREE from "three";
import type { Activity } from "../store/teamStories";
import type { OfficeObjects } from "./officeObjects";
import { acting, type Interaction } from "./employeeActing";
import { employeeRig } from "./employeeRig";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const pi = Math.PI;

// Solve in the limb's sagittal plane. Elbows and knees bend in opposite
// directions. Limit reach so a short employee never hyperextends a joint.
function bend(a: number, b: number, forward: number, down: number, direction: number) {
  const distance = clamp(Math.hypot(forward, down), Math.abs(a-b)+.001, a+b-.001);
  const lower = direction * Math.acos((distance*distance-a*a-b*b)/(2*a*b));
  const upper = -Math.atan2(forward,down)-Math.atan2(b*Math.sin(lower),a+b*Math.cos(lower));
  return [upper,lower];
}

export function employeeModel(o: OfficeObjects, room: THREE.Group, id: string, portrait?: ModelPortrait) {
  const group = o.group(room,0,0);
  group.userData.employeeId = id;
  group.userData.moving = true;
  const { joints, height, mesh, features } = employeeRig(o,group,id,portrait);
  const { hips, spine, neck, head } = joints;
  const { tempo, phase, play } = acting(id,features,joints);
  const limbs = [".R",".L"].map((s,i) => ({
    sign:i?1:-1, thigh:joints["thigh"+s], shin:joints["calf"+s], foot:joints["foot"+s],
    arm:joints["upper"+s], elbow:joints["forearm"+s], hand:joints["hand"+s], fingers:joints["fingers"+s],
  }));
  const prop = o.group(limbs[1].hand,0,0);
  const cup = o.group(prop,-.065,0);
  cup.scale.setScalar(.77);
  o.mug(cup,0,-.077,0);
  const paddle = o.group(prop,0,0);
  o.box(paddle,0,.04,0,.028,.2,.03,"#b97739");
  o.cylinder(paddle,0,.22,0,.108,.108,.026,"#df5736").rotation.x=pi/2;
  prop.traverse(part => { part.userData.unbatched=true; });

  // Allocate the lunch prop only for employees who actually take a seat.
  let sandwich:THREE.Group|undefined;
  const tilt = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1,0,0);
  const last = new THREE.Vector3();
  let distance = 0, priorTime = -1;
  const ankle = .084*height;
  function pose(kind: Activity,t: number,sitting: number,side: number,working: boolean,moving: boolean,fatigue: boolean,
    travelWeight=1, paired=true, interaction?: Interaction) {
    const action = moving ? "walk" : kind;
    const cycling = action === "gym" && interaction?.cycling;
    const running = action === "gym" && !cycling;
    const walking = action === "walk" || running;
    const chatting = action === "coffee" || action === "kitchen";
    const speaking = paired && (action === "pair" || action === "meeting" || chatting);
    const resting = action === "nap" || action === "quiet";
    const writing = action === "review" && interaction?.fixture === "board";
    const lounging = interaction?.fixture === "lounge" && chatting || action === "quiet" && interaction?.fixture === "sofa";
    const typing = (action === "desk" && working) || (action === "review" && !writing);
    const standingUp = moving ? Math.sin(sitting*pi) : 0;
    const pace = walking ? travelWeight : 0;
    const breath = Math.sin(2.08*t*tempo+phase);
    const shift = .7*Math.sin(.87*t*tempo+phase)+.3*Math.sin(.51*t+phase);
    const direction = play(t,speaking,side,fatigue,resting,typing,interaction);
    const { turn, glance, nod, tilt: headTilt } = direction;
    const rinsing = action==="kitchen" && interaction?.rinsing;
    const sip = chatting && !rinsing ? smoothstep(Math.sin(t*.89+phase),.5,.98)*(1-turn) : 0;
    const reach = Math.sin(2*pi*t/1.76-side*pi/2);
    const typeBurst = typing ? smoothstep(Math.sin(t*1.63*tempo+phase),-.99,-.54) : 0;
    // Advance gait by path length in local metres, independent of render rate,
    // office scale or clock speed. A planted foot moves back as the hip advances.
    if (walking && !running && priorTime>=0 && t>priorTime)
      distance += Math.min(group.position.distanceTo(last)/group.scale.x,(t-priorTime)*4);
    last.copy(group.position);
    priorTime=t;
    const stride = running ? t*1.55 : distance/(1.26*height);
    const wave = Math.cos(stride*2*pi);
    const floorHeight = (.94 - (running ? .087 : .062)*pace - .021*(fatigue?1:0)*(1-pace))*height;
    const pelvis = lerp(floorHeight,.692,sitting) + pace*(running ? .045 : .018)*(1-wave*wave);
    hips.position.set(.027*pace*Math.sin(2*pi*stride)+.009*shift*(1-sitting), pelvis, .108*standingUp);
    hips.rotation.set(0,.085*wave*pace,.035*pace*Math.sin(stride*2*pi));
    const lean = (rinsing ? .39 : cycling ? .37 : lounging ? -.115 : writing ? .12 : resting ? (action === "nap" ? -.32 : .04) : running ? .24 : typing ? .21 :
      fatigue ? .155 : speaking ? .055+.05*turn+direction.lean : .035)+breath*.012+standingUp*.36;
    spine.rotation.set(lean,action==="game"?reach*.35:direction.accent*direction.gesture*.105-wave*pace*.165,shift*.017);
    const look = rinsing ? .72 : writing ? .15+.06*Math.cos(phase+2*t) : speaking && interaction?.pitch !== undefined ? interaction.pitch :
      action==="pair" ? (sitting ? -.31 : .29) : typing ? .09+.19*(1-typeBurst) :
      resting ? .34 : fatigue ? .25 : .015;
    const toward = speaking ? (interaction?.yaw ?? 0) : 0;
    neck.rotation.set(-lean*.48+look*.42,glance*.46+toward*.44,.025*shift);
    head.rotation.set(-lean*.48+look*.58+nod-.17*sip,
      glance*(typing ? .36 : .7)+toward*.56-spine.rotation.y*.57,.027*shift+headTilt);
    const lunch=interaction?.lunch;
    if(lunch && !sandwich){
      sandwich=o.group(prop,0,.005,.032);
      for(const [i,color] of ["#dd9b4b","#5a8733","#b84b38","#efcb62","#eab460"].entries()){
        const slice=o.box(sandwich,0,i*.021,0,.163,i===0||i===4?.034:.018,.127,color);
        slice.rotation.y=.09*i;
        slice.userData.unbatched=true;
      }
    }
    if(sandwich)sandwich.visible=!!lunch;
    cup.visible=chatting;
    paddle.visible=action==="game";
    for (const {sign,thigh,shin,foot,arm,elbow,hand,fingers} of limbs) {
      const cycle = (stride + (sign===1 ? .5 : 0))%1;
      const swing = Math.max(0,(cycle-.5)*2);
      const lift = Math.sin(swing*pi);
      const z = .315*height*(cycle<.5 ? 1-4*cycle : 2*smoothstep(swing,0,1)-1);
      const footZ = cycling ? .246 - sign*.14*Math.sin(t*5) : lerp(.048*sign*(1-pace)+pace*z,.426+.039*sign,sitting);
      const footY = cycling ? ankle + .072 + sign*.14*Math.cos(t*5) : ankle + (interaction?.footRest??0) + pace*lift*(running ? .29 : .106);
      const [hip,knee] = bend(.437*height,.422*height,footZ-hips.position.z,pelvis-footY,1);
      thigh.rotation.set(hip,sign*.048,sign*(.026+.065*sitting));
      shin.rotation.set(knee,0,0);
      foot.rotation.set(-hip-knee+pace*lift*(.32-.52*swing),sign*.075,0);
      if (action==="quiet" && !lounging) {
        thigh.rotation.set(-1.6,0,sign*.87);
        shin.rotation.set(2.45,0,-sign*1.22);
        foot.rotation.x=-.84;
      }
      const gesture = direction.gesture*(sign===direction.accent ? 1 : .3+.2*shift);
      const beat = -wave*sign*pace;
      let upper = .09+beat*(running ? .83 : .47)-.21*sitting;
      let lower = running ? -1.34 : -.24-.51*sitting-.17*Math.max(0,-beat);
      let out = .12+.12*sitting, twist=0, wrist=-.04;
      let curl = .18+pace*.22;
      if(cycling) {
        [upper,lower]=bend(.304*height,.265*height,.38,.257,-1);
        upper-=lean;
        out=.105;curl=.95;
      } else if (writing && sign===1) {
        // Reach toward the sticky notes at shoulder height, pausing to read.
        const mark=smoothstep(Math.sin(phase+t*1.8),-.65,.05);
        const sweep=Math.sin(t*5+phase);
        [upper,lower]=bend(.304*height,.265*height,.32+.21*mark,.29-.27*mark+.035*sweep,-1);
        upper-=lean;
        out=.08+.18*sweep;
        wrist=-pi/2-upper-lower-lean;
        curl=.62;
      } else if (typing || (action==="desk" && sitting)) {
        // Aim the fingertips at the keycaps. Both desk heights are measured
        // from the floor of the workstation, independently of body height.
        const tap = Math.sin(t*16*tempo+phase+sign*1.74)*typeBurst;
        const keyboard = sitting ? .897 : 1.15;
        const down = pelvis+height*(.095+.39*Math.cos(lean))-keyboard-.034-.009*tap;
        const forward = .468-.39*height*Math.sin(lean)+.015*shift*sign;
        [upper,lower] = bend(.304*height,.265*height,forward,down,-1);
        upper -= lean;
        out = -.138;
        twist = -sign*1.33;
        wrist = -1.44-upper-lower-lean+.055*tap;
        curl = .28+.18*tap;
      } else if (rinsing) {
        const sweep=.036*Math.sin(t*4);
        [upper,lower]=bend(.304*height,.265*height,.403+sign*sweep,.336,-1);
        upper-=lean;
        out=-.19;
        wrist=-pi/2-upper-lower-lean;
        curl=.93;
        if(sign===1){
          prop.position.set(0,-.08,0);
          prop.rotation.set(0,0,.18*Math.sin(t*3));
        }
      } else if (action==="welcome") {
        upper=-.49; lower=-.62+.12*breath; out=.055;
      } else if (action==="server" || action==="stock") {
        upper=-.87+shift*sign*.33; lower=-.68-.23*breath; out=.06;
      } else if (speaking || chatting) {
        upper = -.1-gesture*.35;
        lower = -.57-.62*sitting-.87*gesture;
        out = .12+.18*gesture;
        twist = sign*gesture*(.7+.34*shift);
        wrist = sign*gesture*.23*breath;
        curl = .29-.22*gesture;
        if(sign===1 && lunch){
          const bite=smoothstep(Math.sin(t*1.02+phase),.2,.94);
          upper=-.21-.51*bite;lower=-1.21-1.19*bite;out=-.17-.22*bite;
          wrist=-pi/2-upper-lower-lean;curl=.87;twist=0;
          prop.position.set(0,-.076,.008);
        }else if (sign===1 && chatting) {
          upper=-.22-.62*sip; lower=-1.32-1.12*sip; out=.04-.39*sip; curl=1.1;
          wrist=-pi/2-upper-lower-lean-.61*sip;
          twist=0;
          prop.position.set(0,-.098,.006);
          prop.rotation.set(0,0,0);
        }
      } else if (action==="game") {
        upper=-.63-(sign===1 ? .81*reach : -.17*reach); lower=-.85;
        out=.48+reach*.23; curl=.9;
        if (sign===1) { prop.position.set(0,-.103,0); prop.rotation.set(pi/2,0,.3*reach); }
      } else if (resting || sitting || standingUp) {
        upper=-.25-.35*standingUp;lower=-.81;out=.1;
      }
      arm.rotation.set(upper,0,sign*out);
      elbow.rotation.set(lower,0,0);
      hand.rotation.set(wrist,twist,0);
      fingers.rotation.set(0,0,-sign*curl);
      if (sign === 1 && (chatting || lunch)) {
        // Cancel the wrist and torso rotations to keep the drink level.
        // Tilt the rim towards the mouth only at the top of a sip.
        prop.quaternion.copy(hips.quaternion).multiply(spine.quaternion)
          .multiply(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion)
          .invert().multiply(tilt.setFromAxisAngle(xAxis,-.38*sip));
      }
    }
  }
  return { group, pose, mesh, head, height };
}
