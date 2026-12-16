import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { textured } from "./surfaceMaps";
import type { OfficeObjects } from "./officeObjects";

export type XYZ = [number,number,number];
export const ink="#282a2b", ivory="#ede2cc", brass="#b28a53", chrome="#949999", walnut="#835535";
type Surface = "wood"|"woven"|"stone"|"mesh"|"steel"|"tile"|"cane";
const maps = new WeakMap<OfficeObjects,Map<string,THREE.Texture>>();
function painted(o:OfficeObjects,key:string,w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  if(!maps.has(o)) maps.set(o,new Map());
  const cache=maps.get(o)!;
  if(!cache.has(key)) cache.set(key,o.texture(w,h,draw));
  return cache.get(key)!;
}

function surface(o:OfficeObjects,kind:Surface,color:string){
  if(kind==="wood")return textured(o,"oak",color);
  if(kind==="steel")return textured(o,"steel",color);
  if(kind==="woven")return textured(o,"linen",color);
  if(kind==="stone")return textured(o,"limestone",color);
  const map=painted(o,kind,384,192,c=>{
    c.fillStyle="#f6f3ed";c.fillRect(0,0,384,192);
    if(kind==="tile"){
      for(let y=0;y<192;y+=32){
        c.fillStyle="#988d7d";c.fillRect(0,y,384,1.7);
        for(let x=0;x<384;x+=96)c.fillRect(x+y%64*1.5,y,1.7,32);
      }
    }else{
      const step=kind==="mesh"?6:12;
      for(let y=0;y<192;y+=step){
        c.fillStyle="#0003";c.fillRect(0,y,384,step*.25);
        for(let x=0;x<384;x+=step){
          c.fillStyle=kind==="mesh"?"#232323":"#0002";
          c.fillRect(x+y%(step*2)/2,y,step*.66,step*.72);
        }
      }
    }
  });
  return new THREE.MeshStandardMaterial({map,color,bumpMap:map,bumpScale:kind==="tile"?.004:.0015,
    roughness:kind==="tile"?.32:.84});
}

// All details use metres in the station's own coordinates. Keep appliances,
// labels and fabric trim separate from the parts that players can repaint.
export function furnishing(o:OfficeObjects,g:THREE.Group){
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:string,part="keep",surfaceType?:Surface){
    if((surfaceType==="wood"||surfaceType==="stone"||surfaceType==="steel") && w>.58 && h>.035 && d>.28)
      return soft([x,y,z],[w,h,d],c,.012,part,surfaceType);
    const b=o.box(g,x,y,z,w,h,d,c);
    b.userData.part=part;
    if(surfaceType){
      b.material=surface(o,surfaceType,c);
      b.userData.paintable=part!=="keep";
    }
    return b;
  }
  function soft(at:XYZ,size:XYZ,c:string,r=.045,part="keep",kind?:Surface){
    const shape=o.geometry("rounded/"+size.join("/")+"/"+r,()=>new RoundedBoxGeometry(...size,r>.033?2:1,r));
    const m=o.mesh(g,shape,kind?
      surface(o,kind,c):o.material(c,.65),...at);
    m.userData.unbatched=!!kind;
    m.userData.part=part;
    m.userData.paintable=part!=="keep";
    return m;
  }
  function wire(path:XYZ[],r:number,color:string){
    const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
    const m=o.mesh(g,o.geometry("wire/"+r+"/"+path.join("/"),()=>new THREE.TubeGeometry(curve,path.length*3,r,6)),o.material(color,.53),0,0,0);
    m.userData.part="keep";
    return m;
  }
  function ring(x:number,y:number,z:number,r:number,tube:number,color:string){
    const m=o.mesh(g,new THREE.TorusGeometry(r,tube,6,24),o.material(color,.44),x,y,z);
    m.userData.part="keep";
    return m;
  }
  function glass(x:number,y:number,z:number,w:number,h:number,d:number,opacity=.18){
    const b=box(x,y,z,w,h,d,"#bbd7d7");
    b.material=new THREE.MeshStandardMaterial({transparent:true,opacity,depthWrite:false,color:"#a8cfcc",roughness:.15});
    b.castShadow=false;
    return b;
  }
  function label(x:number,y:number,z:number,w:number,h:number,text:string,bg=ivory,fg=ink){
    const map=painted(o,[text,bg,fg].join("/"),384,128,c=>{
      c.fillStyle=bg;c.fillRect(0,0,384,128);
      c.font='700 67px "DM Sans Variable", sans-serif';c.fillStyle=fg;c.textAlign="center";
      c.fillText(text,192,84,345);
    });
    const p=o.mesh(g,new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map}),x,y,z);
    p.castShadow=false;
    return p;
  }
  function potted(x:number,y:number,z:number,s=1){
    const p=o.group(g,x,z);
    p.position.y=y;p.scale.setScalar(s);p.userData.part="keep";
    // Give neighboring planters different silhouettes without another mesh.
    p.rotation.y=2.4*Math.sin(5*x+9*z);
    // A foot ring, rolled glaze and recessed soil in a single turned profile.
    // Keeping the speckle in vertex colors lets identical pots instance.
    const vessel=o.geometry("stoneware-planter",()=>{
      const profile=[
        [.076,0],[.08,0],[.081,.007],[.084,.009],[.087,.015],
        [.093,.053],[.101,.104],[.108,.148],[.109,.157],
        [.112,.162],[.112,.171],[.109,.174],[.103,.174],[.101,.17],
        [.10,.161],[.099,.16],[.096,.16],[.077,.161],[.051,.162],[.025,.163],[0,.164],
      ];
      const pot=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),24);
      const vertices=pot.attributes.position, pigment=[];
      const clay=new THREE.Color("#d9c9ae"), earth=new THREE.Color("#503923");
      for(let i=0;i<vertices.count;i++){
        const j=i%profile.length, soil=j>=15;
        const grit=Math.sin((i%(24*profile.length))*27.43)*117.3;
        const t=grit-Math.floor(grit);
        if(soil && j!==profile.length-1)vertices.setY(i,vertices.getY(i)+.003*(t-.5));
        const light=soil ? .45+1.28*t :
          (j<3?.54:j===8?.78:j===11?1.16:j>12?.64:1)*(.9+t*.15);
        const color=soil ? earth : clay;
        pigment.push(color.r*light,color.g*light,color.b*light);
      }
      pot.setAttribute("color",new THREE.Float32BufferAttribute(pigment,3));
      return pot;
    });
    const glaze=o.sharedMaterial("planter-glaze",()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43}));
    o.mesh(p,vessel,glaze,0,0,0);
    o.leaves(p,true);
    return p;
  }
  function book(x:number,y:number,z:number,w:number,c:string){
    // Normalize width and depth so journals and larger books share a
    // binding. Preserve the 54 mm pitch of existing stacks.
    const b=o.group(g,x,z);
    b.position.y=y;b.scale.set(w,1,w);b.userData.part="keep";
    const paper=o.geometry("book-signatures",()=>{
      // Preserve the shaped edge and individual signatures when batchOffice
      // replaces primitive boxes with a common unit cube.
      const pages=new THREE.BufferGeometry().copy(new THREE.BoxGeometry(.974,.042,.662,1,24,1));
      const vertices=pages.attributes.position, colors=[];
      for(let i=0;i<vertices.count;i++){
        const v=vertices.getY(i)/.021;
        const shade=.94-.27*v**8+.077*Math.sin(27.5*v)-.097*Math.cos(32*v);
        // The fore edge curves inward opposite the rounded spine.
        if(vertices.getX(i)>0)vertices.setX(i,.48+.007*v*v);
        colors.push(shade,shade*.93,shade*.81);
      }
      pages.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      return pages;
    });
    const stock=o.sharedMaterial("book-paper",()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91}));
    o.mesh(b,paper,stock,0,.027,0);
    const cloth=o.material(c,.82);
    const board=o.geometry("book-board",()=>new RoundedBoxGeometry(1.01,.006,.7,1,.0028));
    for(const h of [.003,.051])o.mesh(b,board,cloth,.01,h,0);
    const binding=o.geometry("book-spine",()=>new THREE.CylinderGeometry(1,1,.7,12)
      .rotateX(Math.PI/2).scale(.041,.027,1));
    o.mesh(b,binding,cloth,-.489,.027,0);
    const score=new THREE.Color(c).multiplyScalar(.45).getHexString();
    o.box(b,-.411,.0533,0,.012,.0016,.687,"#"+score,.85);
    // A folded ribbon between the signatures breaks the pale page edge.
    o.box(b,.208,.026,.342,.047,.002,.067,"#a8723c");
  }
  function lamp(x:number,z:number){
    const stand=o.group(g,x,z);
    const turning=o.geometry("walnut-tripod",()=>{
      const shaft=new THREE.CylinderGeometry(.016,.024,1.447,12,5);
      const uv=shaft.attributes.uv, colors=[];
      for(let i=0;i<uv.count;i++){
        const grain=.79+.137*Math.sin(31.416*uv.getX(i)+uv.getY(i));
        colors.push(grain,grain,grain);
      }
      shaft.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      return shaft;
    });
    const wood=o.sharedMaterial("lamp-walnut",()=>new THREE.MeshStandardMaterial({
      color:walnut,roughness:.49,vertexColors:true,
    }));
    for(let i=0;i<3;i++){
      const leg=o.group(stand,0,0,i*Math.PI*2/3);
      o.mesh(leg,turning,wood,0,.726,.125).rotation.x=-.151;
      const ferrule=o.cylinder(leg,0,.027,.231,.024,.025,.047,brass);
      ferrule.rotation.x=-.151;ferrule.userData.part="keep";
      o.cylinder(leg,0,.004,.234,.022,.022,.008,ink).userData.part="keep";
      const strut=o.cylinder(leg,0,1.453,.121,.003,.003,.206,brass);
      strut.rotation.x=Math.PI/2+.122;strut.userData.part="keep";
    }
    o.cylinder(stand,0,1.43,0,.028,.039,.085,brass).userData.part="keep";
    o.cylinder(stand,0,1.488,0,.024,.024,.058,ink).userData.part="keep";
    const bulb=o.sphere(stand,0,1.57,0,.057,ivory);
    bulb.scale.y=1.25;bulb.material=o.glow("#fff4cf");bulb.castShadow=false;
    // The cloth is open at both ends, including in the overhead camera.
    // A warm radiant center avoids an extra point light for every office.
    const shade=o.geometry("lamp-shade",()=>{
      const cloth=new THREE.CylinderGeometry(.174,.224,.302,32,8,true);
      const colors=[];
      for(let i=0;i<cloth.attributes.position.count;i++){
        const y=cloth.attributes.uv.getY(i);
        const warmth=.44+.56*Math.sin(Math.PI*y);
        colors.push(warmth,warmth*.91,warmth*.76);
      }
      cloth.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      return cloth;
    });
    const linen=o.sharedMaterial("lamp-linen",()=>{
      const fabric=textured(o,"linen","#fcdbac",3,.75);
      fabric.vertexColors=true;fabric.side=THREE.DoubleSide;
      fabric.emissiveMap=fabric.map;fabric.emissive.set("#ffae5c");fabric.emissiveIntensity=.68;
      return fabric;
    });
    o.mesh(stand,shade,linen,0,1.59,0).castShadow=false;
    for(const [h,r] of [[1.44,.224],[1.74,.174]]){
      const hoop=o.geometry("shade-binding/"+r,()=>new THREE.TorusGeometry(r,.004,5,32));
      const binding=o.mesh(stand,hoop,o.material(brass),0,h,0);
      binding.rotation.x=Math.PI/2;binding.userData.part="keep";
    }
    const cord=furnishing(o,stand);
    cord.wire([[0,1.413,.031],[.02,.845,.104],[.033,.135,.21],[.035,.009,.228],
      [.096,.006,.183],[.159,.006,.114]],.0045,ink);
    o.cylinder(stand,.163,.015,.103,.028,.034,.026,ink).userData.part="keep";
  }
  return {box,soft,wire,ring,glass,label,potted,book,lamp};
}
