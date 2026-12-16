import { Bone, Group, MathUtils, Quaternion, Vector3 } from "three";

// Shared by the cup on the counter and the one carried by the wrist.
// Coordinates are relative to the employee's stance at the Coffee Corner.
export const mugScale=.77;
export const counterYaw=2.94, counterTurn=.84;
export function mugRest(point:Vector3,hand:number,surface:number){
  return point.set(hand*.015,surface+.072*mugScale,.421);
}

// Each foot pivots separately as the employee turns from the counter
// towards their partner, after the mug clears the worktop.
export function coffeePivot(elapsed:number,foot=0){
  const offset=.21*foot;
  return counterTurn*smoothstep(elapsed,.97+offset,1.82+offset);
}

const {clamp,smoothstep,lerp}=MathUtils;
const halfPi=Math.PI/2;
const xAxis=new Vector3(1,0,0), yAxis=new Vector3(0,1,0);
const lengths=[.056,.070,.079,.071];
// Home row rhythm. Each number selects one of the eight typing fingers.
const strokes=[3,6,2,4,1,5,3,7,4,4,2,6,3,5,0,6,2,7,5,3,6,4,1];
const fan=[-.14,-.055,.04,.14];

export function handActions(joints:Record<string,Bone>,height:number){
  const {hips,spine,neck,head,lip}=joints;
  const arms=[".R",".L"].map((s,i)=>({
    sign:i?1:-1,arm:joints["upper"+s],elbow:joints["forearm"+s],hand:joints["hand"+s],
    fingers:joints["fingers"+s],thumb:joints["thumb"+s],
    digits:lengths.map((_,k)=>joints["digit"+k+s]),tips:lengths.map((_,k)=>joints["tip"+k+s]),
    flat:new Quaternion().setFromAxisAngle(xAxis,-halfPi)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),i?-halfPi:halfPi)),
  }));
  type Arm=typeof arms[number];
  const target=new Vector3(),direction=new Vector3(),pole=new Vector3(),chain=new Vector3();
  const rest=new Vector3(),offset=new Vector3(),mouth=new Vector3();
  const body=new Quaternion(),inverse=new Quaternion(),pose=new Quaternion(),rotation=new Quaternion();
  // Grip the handle diagonally, with the heel of each palm below the
  // fingers. Keep the wrist out to the side as the cup tips towards the face.
  const grips=arms.map(({sign})=>new Quaternion()
    .setFromAxisAngle(new Vector3(0,1,0),-sign*.38)
    .multiply(new Quaternion().setFromAxisAngle(xAxis,-halfPi-.44)));

  // Target is given in the employee's local coordinates. Solve the elbow in
  // a plane opening away from the ribs, then remove shoulder and elbow roll
  // from the wrist. Breathing and leaning cannot lift the fingers off a key.
  function reach({sign,arm,elbow,hand}:Arm,sip=0){
    body.copy(hips.quaternion).multiply(spine.quaternion);
    inverse.copy(body).invert();
    target.sub(hips.position).sub(rest.copy(spine.position).applyQuaternion(hips.quaternion))
      .applyQuaternion(inverse).sub(arm.position);
    const a=elbow.position.length(),b=hand.position.length();
    const d=clamp(target.length(),Math.abs(a-b)+.001,a+b-.001);
    direction.copy(target).normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    // Lead the elbow forward and keep it below the shoulder on a sip.
    // A fixed rearward pole aligns with the wrist as it reaches the mouth.
    pole.set(sign*(.48-.16*sip),-1,lerp(-.64,.47,sip));
    pole.addScaledVector(direction,-pole.dot(direction)).normalize();
    chain.copy(direction).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    arm.quaternion.setFromUnitVectors(rest.copy(elbow.position).normalize(),offset.copy(chain).normalize());
    inverse.copy(arm.quaternion).invert();
    chain.negate().addScaledVector(direction,d).normalize().applyQuaternion(inverse);
    elbow.quaternion.setFromUnitVectors(rest.copy(hand.position).normalize(),chain);
    hand.quaternion.copy(body).multiply(arm.quaternion).multiply(elbow.quaternion).invert().multiply(pose);
    // Pronation starts in the forearm. Transfer wrist roll onto the
    // elbow-to-wrist axis without changing either end of the chain.
    const q=hand.quaternion;
    const axis=rest.copy(hand.position).normalize();
    const twist=2*Math.atan2(axis.x*q.x+axis.y*q.y+axis.z*q.z,q.w);
    rotation.setFromAxisAngle(axis,.71*Math.atan2(Math.sin(twist),Math.cos(twist)));
    elbow.quaternion.multiply(rotation);
    hand.quaternion.premultiply(rotation.invert());
  }

  function type(a:Arm,clock:number,burst:number,seated:boolean){
    const {fingers,sign,thumb,tips,digits}=a;
    const step=clock*5.95+.27*Math.sin(clock*3.63);
    const beat=Math.floor(step),phase=step-beat;
    const active=strokes[beat%strokes.length]-(sign>0?4:0);
    const press=burst*smoothstep(phase,.05,.52)*(1-smoothstep(phase,.64,.99));
    const row=Math.sin(clock*2.38+sign*1.7);
    const lift=.003*Math.sin(2.26*clock+sign)-.002*press;
    const above=.048+lift;
    // Both workstations use the same keycaps, 80 mm above the desktop.
    // The standing employee's origin is 50 mm higher than the desk's.
    target.set(.026+sign*(.092+.014*Math.sin(clock*2.74+sign)),
      (seated?.9:1.15)+above,.62-.143*height+.022*row);
    pose.copy(a.flat);
    reach(a);
    fingers.rotation.set(0,0,0);
    thumb.rotation.set(.12,0,-sign*.085);
    for(let k=0;k<4;k++){
      const strength=k===active?press:0;
      const bend=.42+.21*strength+.046*Math.sin(clock*2.7+k+sign);
      // Solve the pad's drop from the two finger sections and pad radius.
      // The fingertips are offset four millimetres towards the palm.
      const proximal=.49*lengths[k]*height;
      const distal=.51*lengths[k]*height-.006;
      const drop=above-(k===0?.009:.0097)-(1-strength)*(.012+.002*Math.cos(k+clock*3));
      const x=proximal+distal*Math.cos(bend), y=distal*Math.sin(bend);
      const base=Math.asin(clamp(drop/Math.hypot(x,y),.04,.96))-Math.atan2(y,x);
      digits[k].rotation.set(-fan[k],0,-sign*base);
      tips[k].rotation.z=-sign*bend;
    }
  }

  function brace(a:Arm,turn:number,surface=.95){
    // Plant the free hand just inside the front edge on the employee's
    // side of the bar. Counter-rotate it while the body turns to listen.
    const {sign,fingers,thumb,digits,tips}=a;
    rotation.setFromAxisAngle(yAxis,sign*(Math.PI-counterYaw+turn));
    target.set(sign*.157,surface+.037,.232).applyQuaternion(rotation);
    pose.copy(rotation).multiply(a.flat);
    reach(a);
    fingers.rotation.set(0,0,0);
    thumb.rotation.set(.09,0,-sign*.18);
    for(let k=0;k<4;k++){
      digits[k].rotation.set(-fan[k]*.68,0,-sign*(.024/(lengths[k]*height)-.10));
      tips[k].rotation.z=-sign*.23;
    }
  }

  function coffee(a:Arm,prop:Group,sip:number,elapsed:number|undefined,settle:number,surface=.95){
    const {sign,thumb,fingers,digits,tips}=a;
    const approach=elapsed===undefined?1:smoothstep(elapsed,0,.56);
    const close=elapsed===undefined?1:smoothstep(elapsed,.38,.7);
    const lift=elapsed===undefined?1:smoothstep(elapsed,.7,1.59);
    // Keep the cup on the counter while the hand approaches from above,
    // close the fingers through the handle, then lift and draw it inward.
    mugRest(target,sign,surface);
    target.lerp(rest.set(sign*(.16+.009*settle),1.136*height+.016*settle,.386),lift);
    target.y+=.044*Math.sin(lift*Math.PI);
    mouth.copy(lip.position).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(neck.quaternion).add(neck.position)
      .applyQuaternion(spine.quaternion).add(spine.position)
      .applyQuaternion(hips.quaternion).add(hips.position);
    // First draw the level mug towards the mouth, then tip it at the rim.
    const contact=1-(1-sip)**1.28;
    const tilt=-.38*smoothstep(sip,.61,1);
    rotation.setFromAxisAngle(xAxis,tilt);
    mouth.sub(offset.set(0,.078*mugScale,-.059*mugScale).applyQuaternion(rotation));
    target.lerp(mouth,contact);
    target.z+=.054*Math.sin(contact*Math.PI);
    const grip=grips[sign===1?1:0];
    pose.copy(rotation).multiply(grip);
    // The handle, knuckles and thumb share one frame, even on the way up.
    prop.quaternion.copy(grip).invert();
    prop.position.set(-sign*.041,-.093,.002);
    target.sub(offset.set(-sign*.065,0,0).applyQuaternion(rotation))
      .sub(offset.copy(prop.position).applyQuaternion(pose));
    if(approach<1){
      offset.set(-sign*.032,-.049,.14).multiplyScalar(1-approach);
      target.sub(offset);
      prop.position.add(offset.applyQuaternion(rotation.copy(pose).invert()));
    }
    reach(a,contact);
    fingers.rotation.set(0,0,-sign*.09);
    thumb.rotation.set(.05+.21*close,0,-sign*lerp(.08,.39,close));
    for(let k=0;k<4;k++){
      digits[k].rotation.set(.055*(k-1.5),0,-sign*lerp(.05,.31+.044*k,close));
      tips[k].rotation.z=-sign*lerp(.14,k===0?1.13:1.42,close);
    }
  }
  return {arms,type,brace,coffee};
}
