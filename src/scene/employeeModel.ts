import type { ModelPortrait } from "../data/founderLooks";
import * as THREE from "three";
import type { Activity } from "../store/teamStories";
import type { OfficeObjects } from "./officeObjects";
import { coffeePivot, handActions, mugScale } from "./employeeHands";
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
  const hands=handActions(joints,height);
  const limbs=hands.arms.map((arm,i)=>{
    const s=i?".L":".R";
    return {...arm,thigh:joints["thigh"+s],shin:joints["calf"+s],foot:joints["foot"+s]};
  });
  const prop = o.group(limbs[1].hand,0,0);
  const cup = o.group(prop,-.065,0);
  cup.name="Employee mug";
  cup.scale.setScalar(mugScale);
  o.mug(cup,0,-.077,0);
  const paddle = o.group(prop,0,0);
  o.box(paddle,0,.04,0,.028,.2,.03,"#b97739");
  o.cylinder(paddle,0,.22,0,.108,.108,.026,"#df5736").rotation.x=pi/2;
  prop.traverse(part => { part.userData.unbatched=true; });

  // Allocate the lunch prop only for employees who actually take a seat.
  let sandwich:THREE.Group|undefined;
  const last = new THREE.Vector3();
  // Solve the two arm segments in shoulder space for a bite at lunch.
  const target=new THREE.Vector3(), offset=new THREE.Vector3(), chain=new THREE.Vector3();
  const wristPose=new THREE.Quaternion(), torso=new THREE.Quaternion(), correction=new THREE.Quaternion();
  function bringToMouth(weight:number){
    const {arm,elbow,hand}=limbs[1];
    const lip=joints.lip;
    target.copy(lip.position).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(neck.quaternion).add(neck.position).sub(arm.position);
    wristPose.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion);
    offset.set(0,.061,-.031);
    offset.applyQuaternion(prop.quaternion).add(prop.position).applyQuaternion(wristPose);
    target.sub(offset);
    const a=elbow.position.length(),b=hand.position.length();
    const [,bendAngle]=bend(a,b,target.length(),0,-1);
    elbow.rotation.x=lerp(elbow.rotation.x,bendAngle,weight);
    chain.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion);
    correction.setFromUnitVectors(chain.normalize(),target.normalize());
    torso.copy(arm.quaternion).premultiply(correction);
    arm.quaternion.slerp(torso,weight);
    hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(wristPose);
  }
  let distance = 0, priorTime = -1;
  const ankle = .084*height;
  const stepLength=(1.255+.068*Math.sin(phase))*height;
  const shoulderBias=.032*Math.cos(phase);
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
    // The display center is 55 cm above the desktop, 1.02 m from the
    // home position. Keep this target still while the head moves.
    if(action==="desk" && working)joints.displayTarget.position.set(0,1.62-.25*sitting,1.02);
    else joints.displayTarget.position.set(0,0,0);
    const standingUp = moving ? Math.sin(sitting*pi) : 0;
    const pace = walking ? travelWeight : 0;
    const breath = Math.sin(1.64*t*tempo+phase+.23*Math.sin(t*.72));
    const settle = Math.sin(.69*t*tempo+phase)+.19*Math.sin(1.83*t+.5*phase);
    const shift = .7*Math.sin(.87*t*tempo+phase)+.3*Math.sin(.51*t+phase);
    const rinsing = action==="kitchen" && interaction?.rinsing;
    const elapsed=interaction?.coffeeElapsed;
    const ready=elapsed===undefined?1:smoothstep(elapsed,1.4,2.05);
    // Sip in the middle of a listening turn. Let the arm complete its
    // arc even when the speaker starts the next sentence a little early.
    const drinkBeat=paired && interaction?.cue!==undefined
      ? -side*Math.sin((t+interaction.cue)*1.03+.085*Math.sin(phase))
      : Math.sin(t*.89+phase);
    const sip=chatting && !rinsing ? smoothstep(drinkBeat,.17,.962)*ready : 0;
    const direction = play(t,speaking,side,fatigue,resting,typing,interaction,sip);
    const { turn, glance, nod, tilt: headTilt } = direction;
    const reach = Math.sin(2*pi*t/1.76-side*pi/2);
    const typeBurst = typing ? smoothstep(Math.sin(t*1.63*tempo+phase),-.99,-.54) : 0;
    // Advance gait by path length in local metres, independent of render rate,
    // office scale or clock speed. A planted foot moves back as the hip advances.
    if (walking && pace>0 && !running && priorTime>=0 && t>priorTime)
      distance += Math.min(Math.hypot(group.position.x-last.x,group.position.z-last.z)/group.scale.x,(t-priorTime)*4);
    last.copy(group.position);
    priorTime=t;
    const stride = running ? t*1.55 : distance/stepLength;
    const wave = Math.cos(stride*2*pi);
    const support=Math.sin(2*pi*stride)*pace;
    const balance=settle*(1-pace)*(1-sitting);
    const floorHeight = (.938 - (running ? .087 : .055)*pace - .018*(fatigue?1:0)*(1-pace))*height;
    // Taller actors soften the knees as they bend over the worktop.
    // Keep the wrist within reach throughout the close and release.
    const pickup=elapsed===undefined?0:1-smoothstep(elapsed,.72,1.54);
    const pelvis = lerp(floorHeight,.692,sitting) + pace*(running ? .045 : .029)*(1-wave*wave)
      -pickup*lerp(.008,.058,smoothstep(height,.96,1.052));
    // Shift mass over the load-bearing foot. Shoulders counter-rotate a
    // fraction later than the pelvis, with a quieter motion while seated.
    hips.position.set(-.028*support+.019*balance, pelvis, .108*standingUp);
    hips.rotation.set(0,.085*wave*pace+.022*balance,-.038*support-.015*balance);
    const lean = (rinsing ? .39 : cycling ? .37 : lounging ? -.115 : writing ? .12 : resting ? (action === "nap" ? -.32 : .04) : running ? .24 : typing ? .167+.055*typeBurst+.024*settle :
      fatigue ? .155 : speaking ? .055+.05*turn+direction.lean : .035)+breath*.012+standingUp*.36
      +pickup*.174;
    spine.rotation.set(lean,action==="game"?reach*.35:direction.accent*direction.gesture*.105-Math.cos(stride*2*pi-.26)*pace*.16,
      .047*support+shift*.016+.023*balance);
    const look = rinsing ? .72 : writing ? .15+.06*Math.cos(phase+2*t) : speaking && interaction?.pitch !== undefined ? interaction.pitch :
      action==="pair" ? (sitting ? -.31 : .29) : typing ? .09+.19*(1-typeBurst) :
      resting ? .34 : fatigue ? .25 : .015;
    const toward = speaking ? lerp(side*.05,interaction?.yaw??0,ready) : walking ? interaction?.turnAhead ?? 0 : 0;
    neck.rotation.set(-lean*.48+look*.42,glance*.46+toward*.44,.025*shift);
    head.rotation.set(-lean*.48+look*.58+nod-.17*sip,
      glance*(typing ? .36 : .7)+toward*.56-spine.rotation.y*.57,.027*shift+headTilt);
    head.rotation.z+=.02*support;
    head.rotation.x+=.31*(1-ready);
    if(chatting){
      joints.gaze.position.y-=.0021*(1-ready)+.0012*sip;
      joints.lids.scale.y*=1-.27*sip;
    }
    const lunch=interaction?.lunch;
    const bite=lunch ? smoothstep(Math.sin(t*1.02+phase),.2,.94) : 0;
    if(lunch && !sandwich){
      sandwich=o.group(prop,0,.005,.032);
      for(const [i,color] of ["#dd9b4b","#5a8733","#b84b38","#efcb62","#eab460"].entries()){
        const slice=o.box(sandwich,0,i*.021,0,.163,i===0||i===4?.034:.018,.127,color);
        slice.rotation.y=.09*i;
        slice.userData.unbatched=true;
      }
    }
    if(sandwich)sandwich.visible=!!lunch;
    const drinkHand=elapsed!==undefined ? side : 1;
    const holding=limbs[drinkHand===1?1:0].hand;
    if(prop.parent!==holding)holding.add(prop);
    cup.position.x=-drinkHand*.065;
    cup.scale.x=drinkHand*mugScale;
    cup.visible=chatting;
    paddle.visible=action==="game";
    for (const limb of limbs) {
      const {sign,thigh,shin,foot,arm,elbow,hand,fingers,digits,tips,thumb}=limb;
      const cycle = (stride + (sign===1 ? .5 : 0))%1;
      const swing = Math.max(0,(cycle-.5)*2);
      const lift = Math.sin(swing*pi);
      const z = stepLength*.25*(cycle<.5 ? 1-4*cycle : 2*smoothstep(swing,0,1)-1);
      // Rock from the heel onto the ball of the foot, then clear the
      // ground with the toes before extending for the next heel strike.
      const toeOff=smoothstep(cycle,.365,.52)*(1-smoothstep(cycle,.52,.82));
      const heelStrike=1-smoothstep(Math.min(cycle,1-cycle),0,.093);
      const roll=.295*toeOff-.14*heelStrike;
      const footZ = cycling ? .246 - sign*.14*Math.sin(t*5) : lerp(.048*sign*(1-pace)+pace*z,.426+.039*sign,sitting);
      const footY = cycling ? ankle + .072 + sign*.14*Math.cos(t*5) : ankle + (interaction?.footRest??0) + pace*(lift*(running ? .29 : .082)+.044*toeOff+.011*heelStrike);
      const [hip,knee] = bend(.437*height,.422*height,footZ-hips.position.z,pelvis-footY,1);
      thigh.rotation.set(hip,sign*.048,sign*(.026+.065*sitting));
      if(paired && elapsed!==undefined){
        thigh.rotation.y=side*(coffeePivot(elapsed,sign*side)-coffeePivot(elapsed));
      }
      shin.rotation.set(knee,0,0);
      foot.rotation.set(-hip-knee+pace*(roll+lift*(.19-.34*swing)),sign*.075,0);
      if (action==="quiet" && !lounging) {
        thigh.rotation.set(-1.6,0,sign*.87);
        shin.rotation.set(2.45,0,-sign*1.22);
        foot.rotation.x=-.84;
      }
      const gesture = direction.gesture*(sign===direction.accent ? 1 : .3+.2*shift);
      const beat = -Math.cos(stride*2*pi-.21)*sign*pace;
      let upper = .09+beat*(running ? .83 : .414)-.21*sitting+.027*shift+sign*shoulderBias;
      let lower = running ? -1.34 : -.24-.51*sitting-.17*Math.max(0,-beat);
      let out = .12+.12*sitting, twist=0, wrist=-.04;
      let curl = .23+pace*.13+.052*settle;
      if(walking){
        wrist+=sign*.081*support+.032*shift;
        twist=sign*(.083+.06*beat);
        out+=.038*sign*balance;
      }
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
        hands.type(limb,t*tempo+phase,typeBurst,!!sitting);
        continue;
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
          upper=-.21-.51*bite;lower=-1.21-1.19*bite;out=-.17-.22*bite;
          wrist=-pi/2-upper-lower-lean;curl=.87;twist=0;
          prop.position.set(0,-.076,.008);
        }else if (sign===drinkHand && chatting) {
          hands.coffee(limb,prop,sip,elapsed,settle,interaction?.coffeeSurface);
          continue;
        }else if(elapsed!==undefined){
          hands.brace(limb,paired?coffeePivot(elapsed):0,interaction?.coffeeSurface);
          continue;
        }
      } else if (action==="game") {
        upper=-.63-(sign===1 ? .81*reach : -.17*reach); lower=-.85;
        out=.48+reach*.23; curl=.9;
        if (sign===1) { prop.position.set(0,-.103,0); prop.rotation.set(pi/2,0,.3*reach); }
      } else if (resting || sitting || standingUp) {
        upper=-.28-.35*standingUp+.047*sign*shift;
        lower=-.77+.064*settle;out=.092-.039*sitting;
      }
      arm.rotation.set(upper,0,sign*out);
      elbow.rotation.set(lower,0,0);
      hand.rotation.set(wrist,twist,0);
      fingers.rotation.set(0,0,-sign*curl);
      thumb.rotation.set(.04,0,-sign*.16*curl);
      for(let k=0;k<digits.length;k++){
        const relax=(3-k)*.029+.017*Math.sin(phase+t*2.3+k);
        digits[k].rotation.set(.026*(1.5-k),0,-sign*(.04+curl*.18+relax));
        tips[k].rotation.z=-sign*(.06+.51*curl+relax);
      }
      if (sign === 1 && (rinsing || lunch)) {
        prop.quaternion.copy(hips.quaternion).multiply(spine.quaternion)
          .multiply(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion).invert();
        const contact=smoothstep(bite,.39,.957);
        if(contact)bringToMouth(contact);
      }
    }
  }
  return { group, pose, mesh, head, height,
    get distance(){return distance;},
    resume(metres:number){distance=metres;priorTime=-1;}
  };
}
