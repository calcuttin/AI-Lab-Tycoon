import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { staffPortraitIds } from "../data/staffPortraits";
import { employeeModel } from "../scene/employeeModel";
import { OfficeObjects } from "../scene/officeObjects";
import "./employeeStudy.css";

const poses=["Conversation","Keyboard","Coffee","Walking"] as const;
const cast=[...Array.from({length:50},(_,i)=>i),...staffPortraitIds];
const query=new URLSearchParams(location.search);

export default function EmployeeStudy(){
  const [start,setStart]=useState(Math.max(0,parseInt(query.get("first")??"0",10)||0)%cast.length);
  const [pose,setPose]=useState<typeof poses[number]>("Conversation");
  const [paused,setPaused]=useState(matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [angle,setAngle]=useState(3);
  const [wide,setWide]=useState(false);
  const [solo,setSolo]=useState<number|undefined>(query.has("solo")?0:undefined);
  const canvas=useRef<HTMLCanvasElement>(null);
  const settings=useRef({pose,paused,angle,wide,solo});
  useEffect(()=>{settings.current={pose,paused,angle,wide,solo};},[pose,paused,angle,wide,solo]);
  useEffect(()=>{
    const target=canvas.current!;
    const renderer=new THREE.WebGLRenderer({canvas:target,antialias:true,alpha:true});
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    const camera=new THREE.PerspectiveCamera(24,1,.025,16);
    const assets=new OfficeObjects(),scene=new THREE.Scene(),room=new THREE.Group();
    const key=new THREE.DirectionalLight(0xfff1e7,2.25),rim=new THREE.DirectionalLight(0xffe1bb,3.2);
    key.position.set(-4,3,5);rim.position.set(4,3,-3);
    scene.add(room,key,rim,new THREE.HemisphereLight(0xfffaff,0xb7ada6,1.43));
    const people=[0,1,2].map(i=>employeeModel(assets,room,"study-"+(start+i),cast[(start+i)%cast.length]));
    const resize=new ResizeObserver(()=>{
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));
      renderer.setSize(target.clientWidth,target.clientHeight,false);
    });
    resize.observe(target);
    let last=0,t=1;
    renderer.setScissorTest(true);
    renderer.setAnimationLoop(now=>{
      if(now-last<1000/30)return;
      const {paused,angle,pose,wide,solo}=settings.current;
      if(!paused)t+=Math.min(.05,(now-last)/1000);
      last=now;
      const cols=solo!==undefined || target.clientWidth<620?1:3,w=target.clientWidth/cols,h=target.clientHeight;
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      for(const [i,p] of people.entries()){
        if(cols===1 && i!==(solo??0))continue;
        const column=cols===1?0:i;
        for(const person of people)person.group.visible=p===person;
        const walking=pose==="Walking",seated=pose==="Keyboard",conversation=pose==="Conversation";
        const activity=walking?"walk":seated?"desk":conversation?"meeting":"coffee";
        p.group.position.z=walking?t*(1.35+i*.086):0;
        p.pose(activity,t,+seated,i===1?-1:1,seated,walking,false,1,conversation,{pitch:0,yaw:.045});
        const y=wide?.92*p.height:(seated?.692:walking?.885*p.height:.94*p.height)+.665*p.height;
        const distance=(wide?Math.max(5.16,1.62/camera.aspect):Math.max(solo===undefined?1.26:1.12,.78/camera.aspect))*p.height;
        const az=angle*Math.PI/180;
        const z=p.group.position.z+(seated?.14:.04);
        camera.position.set(distance*Math.sin(az),y+.06,z+distance*Math.cos(az));
        camera.lookAt(0,y,z);
        renderer.setViewport(column*w,0,w,h);
        renderer.setScissor(column*w,0,w,h);
        renderer.render(scene,camera);
      }
    });
    return ()=>{resize.disconnect();renderer.setAnimationLoop(null);assets.dispose(room);renderer.dispose();};
  },[start]);
  const advance=(n:number)=>setStart((start+cast.length+(solo===undefined?n:Math.sign(n)))%cast.length);
  return <main className="employee-study">
    <header><h1>Employee studio</h1><div><button onClick={()=>advance(-3)}>← Previous</button>
      <button onClick={()=>advance(3)}>Next →</button></div></header>
    <section className={solo===undefined?"":"solo"}><canvas ref={canvas} />{[0,1,2].map(i=>{
      if(solo!==undefined && solo!==i)return null;
      const key=cast[(start+i)%cast.length];
      const style=typeof key==="number"?{backgroundImage:"url(/team/portraits-"+(key<25?"a":"b")+".jpg)",
        backgroundSize:"500% 500%",backgroundPosition:(key%5*25)+"% "+(Math.floor(key/5)%5*25)+"%"}
        :{backgroundImage:"url(/images/staff/"+key+".jpg)",backgroundSize:"cover"};
      return <div key={i}><button onClick={()=>setSolo(solo===undefined?i:undefined)}>
        <span style={style}/>{solo===undefined?(typeof key==="number"?"Portrait "+(key+1):key)+" ↗":"Show all"}</button></div>;
    })}</section>
    <footer><div>{poses.map(p=><button key={p} aria-pressed={pose===p} onClick={()=>{setPose(p);setWide(p==="Walking");}}>{p}</button>)}</div>
      <div><label>Angle <input type="range" min="-90" max="90" value={angle} onChange={e=>setAngle(+e.target.value)}/></label>
        <button onClick={()=>setWide(!wide)}>{wide?"Close up":"Full body"}</button>
        <button onClick={()=>setPaused(!paused)}>{paused?"Play":"Pause"}</button></div></footer>
  </main>;
}
