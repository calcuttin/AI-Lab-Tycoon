import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, chrome } from "./furnishing";
import { textured } from "./surfaceMaps";

// Form the lumbar arch and shoulder taper in the same space for the net
// and its perimeter tubing. Positive Z is the back of a seated employee.
function backAt(u:number,v:number){
  const width=.247+.014*Math.sin(v*Math.PI)-.034*Math.exp(-(((v-.23)/.21)**2));
  const corner=Math.abs(u)**8;
  return new THREE.Vector3(u*width,.59+.612*v+.156*corner*(.5-v),
    .242+.096*v-.065*u*u-.067*Math.exp(-(((v-.29)/.22)**2)));
}

function chairBack(){
  const net=new THREE.PlaneGeometry(1,1,16,18);
  const {position,uv}=net.attributes;
  for(let i=0;i<position.count;i++){
    const p=backAt(uv.getX(i)*2-1,uv.getY(i));
    position.setXYZ(i,p.x,p.y,p.z);
  }
  net.computeVertexNormals();
  return net;
}

function rim(){
  const path=[];
  for(let j=0;j<4;j++)for(let i=0;i<12;i++){
    const t=i/12;
    path.push([backAt(t*2-1,0),backAt(1,t),backAt(1-t*2,1),backAt(-1,1-t)][j]);
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path,true),64,.018,8,true);
}

function weave(){
  const bytes=new Uint8Array(16*16*4);
  for(let i=0;i<256;i++){
    const x=i%16,y=i>>4;
    const thread=x<4 || y<5;
    bytes.set([210,210,210,thread?255:0],i*4);
  }
  const map=new THREE.DataTexture(bytes,16,16);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(53,69);
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({color:"#4b5356",map,alphaTest:.41,side:THREE.DoubleSide,roughness:.86});
}

export function taskChair(o:OfficeObjects,parent:THREE.Object3D,x:number,z:number,color:string){
  const g=o.group(parent,x,z);
  g.userData.part="detail";
  const {soft,wire}=furnishing(o,g);
  const hardware=o.material("#303436",.4,.27);
  const base=o.group(g,0,0);
  base.userData.part="keep";
  o.cylinder(base,0,.208,0,.05,.057,.211,ink);
  o.cylinder(base,0,.349,0,.031,.031,.151,chrome);
  o.cylinder(base,0,.142,0,.078,.086,.078,ink);
  for(let i=0;i<5;i++){
    const leg=o.group(base,0,0,i*Math.PI*.4);
    const spoke=o.mesh(leg,o.geometry("chair-spoke",()=>{
      const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(0,.155,0),new THREE.Vector3(0,.139,.156),new THREE.Vector3(0,.094,.306)]),6,.027,8);
      return tube.scale(1.2,.86,1);
    }),hardware,0,.018,0);
    spoke.name="Caster spoke";
    o.cylinder(leg,0,.082,.307,.017,.017,.074,chrome);
    for(const s of [-1,1]){
      o.cylinder(leg,.017*s,.041,.32,.039,.039,.027,"#232427").rotation.z=Math.PI/2;
      o.cylinder(leg,.031*s,.041,.32,.016,.016,.005,"#596162").rotation.z=Math.PI/2;
    }
  }
  soft([0,.427,0],[.314,.091,.31],ink,.029);
  wire([[0,.427,0],[.177,.402,.074],[.274,.389,.057]],.011,chrome);
  soft([.266,.387,.055],[.051,.029,.088],ink,.014);
  soft([0,.498,0],[.538,.097,.502],ink,.044);
  const cushion=o.mesh(g,o.geometry("chair-pad",()=>{
    const pad=new RoundedBoxGeometry(.556,.124,.505,3,.061);
    const p=pad.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      p.setY(i,p.getY(i)+.023*(x/.28)**2-.016*(z/.25)**4);
      const n=pad.attributes.normal, ny=n.getY(i);
      n.setXYZ(i,n.getX(i)-ny*.046*x/.28**2,ny,n.getZ(i)+ny*.064*z**3/.25**4);
    }
    pad.normalizeNormals();
    return pad;
  }),textured(o,"linen",color),0,.535,0);
  cushion.userData.paintable=true;
  cushion.userData.unbatched=true;
  const net=o.mesh(g,o.geometry("chair-back",chairBack),o.sharedMaterial("chair-weave",weave),0,0,0);
  net.name="Suspended mesh";
  net.userData.part="keep";
  o.mesh(g,o.geometry("chair-rim",rim),hardware,0,0,0).userData.part="keep";
  for(const s of [-1,1]){
    wire([[s*.044,.432,.066],[s*.112,.471,.271],[s*.132,.647,.313],[s*.214,.802,.226]],.022,ink);
    wire([[s*.164,.478,0],[s*.292,.497,0],[s*.307,.64,-.015]],.023,ink);
    o.cylinder(base,s*.306,.716,-.012,.017,.017,.191,chrome);
    soft([s*.305,.816,-.025],[.085,.047,.288],ink,.022);
  }
  wire([[-.222,.805,.215],[0,.78,.252],[.222,.805,.215]],.022,ink);
  return g;
}

// Each cap has its own bevel. Merge the whole keyboard before instancing so
// moving a desk doesn't add sixty separate objects to the render loop.
function caps(){
  const parts:THREE.BufferGeometry[]=[];
  const rows=[[...Array(13).fill(1),2],[1.5,...Array(12).fill(1),1.5],
    [1.75,...Array(11).fill(1),2.25],[2.25,...Array(10).fill(1),2.75],
    [1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]];
  rows.forEach((row,j)=>{
    let left=-.244;
    for(const units of row){
      const w=units*.0325;
      parts.push(new RoundedBoxGeometry(w-.0038,.014,.029,1,.0035)
        .translate(left+w/2,0,(j-2)*.033));
      left+=w;
    }
  });
  return mergeGeometries(parts);
}

export function keyboard(o:OfficeObjects,g:THREE.Group,h:number){
  const {soft}=furnishing(o,g);
  soft([-.026,h+.052,.22],[.518,.028,.192],"#292c2f",.012);
  const keys=o.mesh(g,o.geometry("keycaps",caps),o.material("#42454a",.48),-.026,h+.073,.22);
  keys.name="Mechanical keycaps";
  keys.userData.part="keep";
  const legends=o.sharedMaterial("legends",()=>{
    const map=o.texture(1024,352,c=>{
      c.fillStyle="#eae7da";c.textAlign="center";c.font="bold 23px monospace";
      const rows=["~1234567890-=","QWERTYUIOP[]","ASDFGHJKL;'","ZXCVBNM,./"];
      rows.forEach((row,j)=>[...row].forEach((l,i)=>c.fillText(l,34+68.27*(i+[0,1.5,1.75,2.25][j]),43+j*70.4)));
      c.font="bold 19px monospace";
      for(const [text,x,y] of [["tab",52,113],["shift",77,255],["enter",947,183],["ctrl",43,325],["alt",208,325]] as const)c.fillText(text,x,y);
    });
    return new THREE.MeshStandardMaterial({map,alphaTest:.32,roughness:.68});
  });
  const top=o.mesh(g,o.geometry("keyprint",()=>new THREE.PlaneGeometry(.4875,.165)),legends,-.026,h+.0803,.22);
  top.rotation.x=-Math.PI/2;top.castShadow=false;
}

export function display(o:OfficeObjects,g:THREE.Group,x:number,y:number,z:number){
  const {soft,box,wire}=furnishing(o,g);
  soft([x,y+.013,z],[.352,.03,.209],"#34383b",.013);
  soft([x,y+.228,z-.038],[.081,.43,.05],"#404449",.017);
  soft([x,y+.51,z],[.821,.513,.06],"#1b1e20",.022);
  soft([x,y+.494,z-.038],[.473,.312,.061],"#2c3034",.03);
  for(let i=0;i<13;i++)box(x-.15+i*.025,y+.606,z-.069,.012,.042,.004,"#111416");
  box(x+.371,y+.266,z+.032,.013,.004,.004,chrome).material=o.glow("#bdf9ed");
  wire([[x+.113,y+.34,z-.049],[x+.054,y+.234,z-.092],[x-.015,y+.147,z-.096],[x-.035,y+.017,z-.162]],.007,ink);
  o.cylinder(g,x-.035,y+.003,z-.162,.031,.031,.009,ink);
}

// Broad, folded leaves with a raised midrib and drooping tips. Vertex colours
// vary by leaf so a whole plant needs only one foliage material.
export function foliage(small:boolean){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[];
  for(let i=0;i<(small?12:23);i++){
    const angle=i*2.39996, t=(i%7)/6;
    const height=small?.174:.479;
    const stem=small?0:.24+.62*t;
    const length=(small?.149:.356)*(.84+.15*Math.sin(i*24));
    const spread=small?.021:.114;
    const color=new THREE.Color(["#446230","#668643","#345932","#83a154"][i%4]);
    const start=positions.length/3;
    for(let j=0;j<=9;j++){
      const u=j/9;
      const leafWidth=length*.303*Math.pow(Math.sin(Math.PI*u),.68);
      const r=spread+length*(1.04-t*.61)*u;
      const h=height+stem+length*((.63+t*.61)*u-(small?.25:.93)*u*u);
      for(const v of [-1,0,1]){
        const side=leafWidth*v;
        positions.push(r*Math.sin(angle)+side*Math.cos(angle),h+leafWidth*Math.abs(v)*.27,
          r*Math.cos(angle)-side*Math.sin(angle));
        colors.push(...color.clone().multiplyScalar(v===0?1.21:.83+u*.22).toArray());
        const k=start+3*j+v+1;
        if(j>0 && v!==1)indices.push(k-3,k,k+1,k-3,k+1,k-2);
      }
    }
    if(!small){
      const k=positions.length/3;
      for(const y of [0,1])for(let j=0;j<4;j++){
        positions.push(y*spread*Math.sin(angle)+.006*Math.sin(j*Math.PI/2),height+y*stem,
          y*spread*Math.cos(angle)+.006*Math.cos(j*Math.PI/2));
        colors.push(.073,.105,.029);
        if(y===1){const a=k+j,b=k+(j+1)%4;indices.push(a,a+4,b,b,a+4,b+4);}
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
