import { deskFrame, deskMouse, dualMount } from "./deskHardware";
import { workstationScreen } from "./workstationScreens";
import { createOfficeMaterials } from "./officeMaterials";
import {employeeSurface} from "./employeeSurface";
import { taskChair, display, keyboard, foliage } from "./furnitureGeometry";
import { releaseSurfaces, textured } from "./surfaceMaps";
import { furnishing } from "./furnishing";
import { coffeeMaker } from "./coffee";
import * as THREE from "three";
import { defaultCompanyName } from "../data/company";

// Original, editable game assets. Units are meters; Y is up.
export class OfficeObjects {
  onTextureReady?:()=>void;
  readonly companyName: string;
  constructor(companyName = defaultCompanyName) {
    this.companyName = companyName;
  }

  // Keep the player's capitalization. Balance longer names across two
  // lines, using the canvas width limit for unbroken words.
  paintCompany(ctx: CanvasRenderingContext2D, x:number, y:number, width:number, height:number) {
    ctx.save();
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.font = "bold 100px sans-serif";
    const measure = (s:string) => ctx.measureText(s).width;
    const name = this.companyName;
    let lines = [name];
    if (measure(name) * height > width * 155) {
      const words=name.split(" ");
      let best=Infinity;
      for(let i=1;i<words.length;i++) {
        const pair=[words.slice(0,i).join(" "),words.slice(i).join(" ")];
        const longest=Math.max(...pair.map(measure));
        if(longest<best) { lines=pair; best=longest; }
      }
    }
    const lineHeight=height/lines.length;
    const fontSize=Math.min(lineHeight*.91,100*width/Math.max(...lines.map(measure),1));
    ctx.font="bold "+Math.max(fontSize,lineHeight*.57)+"px sans-serif";
    lines.forEach((line,i)=>ctx.fillText(line,x,y+(i-(lines.length-1)/2)*lineHeight,width));
    ctx.restore();
  }

  private readonly scans=createOfficeMaterials(()=>this.onTextureReady?.());
  private readonly furnitureLoads:Promise<void>[]=[];
  garageFinish(surface:THREE.MeshStandardMaterial,width:number,depth:number){
    this.furnitureLoads.push(this.scans.detail(surface,"garage_floor",width/4,depth/4));
  }
  upholstery(color:string,u:number,v:number){
    return this.sharedMaterial(["upholstery",color,u,v].join("/"),()=>{
      const cloth=textured(this,"linen",color,u*1.7,v*1.7);
      this.furnitureLoads.push(this.scans.detail(cloth,"fabric_pattern_07",u,v));
      return cloth;
    });
  }
  worktopMaterial(color:string){
    return this.sharedMaterial("worktop/"+color,()=>{
      const m=textured(this,"oak",color);
      this.furnitureLoads.push(this.scans.worktop(m));
      return m;
    });
  }
  finishWorktop(top:THREE.Mesh,color:string,width:number,depth:number){
    top.material=this.worktopMaterial(color);
    top.userData.paintable=top.userData.part!=="keep";
    // World-scale grain wraps across the rolled lip. Default box UVs
    // squeeze an entire board into the front edge of the desktop.
    const source=top.geometry;
    top.geometry=this.geometry("grain/"+source.uuid,()=>{
      const geo=source.clone();
      geo.computeBoundingBox();
      const surface=geo.boundingBox!.max.y;
      const {position:p,normal:n,uv}=geo.attributes;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),drop=surface-p.getY(i);
        const u=Math.sign(x)*(Math.abs(x)+Math.abs(n.getX(i))*drop);
        const v=Math.sign(z)*(Math.abs(z)+Math.abs(n.getZ(i))*drop);
        uv.setXY(i,.5+u*.57+width*.11,.5-v*.57+depth*.13);
      }
      return geo;
    });
  }
  whenFurnitureReady(){
    return Promise.all(this.furnitureLoads);
  }
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private geometries = new Map<string, THREE.BufferGeometry>();
  private lamps = new Map<string, THREE.MeshBasicMaterial>();
  private motions: ((time: number) => void)[] = [];

  // A shared, feathered contact shadow keeps small props grounded even
  // on floors beyond the directional light's shadow camera.
  private contactMaterial?: THREE.MeshBasicMaterial;
  contact(parent: THREE.Object3D, x:number, z:number, width:number, depth:number) {
    if (!this.contactMaterial) {
      const map = this.texture(96,96,ctx=>{
        const gradient = ctx.createRadialGradient(48,48,6,48,48,48);
        gradient.addColorStop(0,"rgba(38,24,17,.44)");
        gradient.addColorStop(.6,"rgba(38,24,17,.26)");
        gradient.addColorStop(1,"rgba(38,24,17,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0,0,96,96);
      });
      this.contactMaterial = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
      this.geometries.set("contact",new THREE.PlaneGeometry(1,1));
    }
    const shade = this.mesh(parent,this.geometries.get("contact")!,this.contactMaterial,x,.012,z);
    shade.rotation.x = -Math.PI/2;
    shade.scale.set(width,depth,1);
    shade.castShadow = shade.receiveShadow = false;
    shade.raycast = () => {};
  }

  geometry(key:string,build:()=>THREE.BufferGeometry){
    if(!this.geometries.has(key))this.geometries.set(key,build());
    return this.geometries.get(key)!;
  }
  sharedMaterial(key:string,build:()=>THREE.MeshStandardMaterial){
    if(!this.materials.has(key))this.materials.set(key,build());
    return this.materials.get(key)!;
  }
  leaves(parent:THREE.Group,small=false){
    const mesh=this.mesh(parent,this.geometry(small?"succulent":"foliage",()=>foliage(small)),
      this.sharedMaterial("leaves",()=>new THREE.MeshStandardMaterial({
        vertexColors:true,side:THREE.DoubleSide,roughness:.57
      })),0,0,0);
    mesh.userData.part="keep";
    mesh.userData.unbatched=true;
  }
  private readonly skinLoads = new Map<number, Promise<void>>();
  staffMaterial(index:number) {
    const page=Math.floor(index/25);
    return this.sharedMaterial("employee-fabric-"+page,()=>{
      const {material,ready}=employeeSurface(page,()=>this.onTextureReady?.());
      this.skinLoads.set(page,ready);
      return material;
    });
  }
  whenSkinsReady(){
    return Promise.all(this.skinLoads.values());
  }

  glow(color: string) {
    if (!this.lamps.has(color)) this.lamps.set(color, new THREE.MeshBasicMaterial({ color }));
    return this.lamps.get(color)!;
  }

  animate(object: THREE.Object3D, motion: (time: number) => void) {
    object.userData.moving = true;
    this.motions.push(motion);
    motion(0);
  }

  tick(time: number) {
    this.motions.forEach(motion => motion(time));
  }

  readonly animatedScreens: THREE.MeshStandardMaterial[] = [];
  readonly leds: THREE.Mesh[] = [];

  material(color: string, roughness = 0.7, metalness = 0) {
    if(!metalness && roughness===.7){
      if(color==="#949999"||color==="#b28a53"||color==="#e6ac4a"){metalness=.76;roughness=.31;}
      else if(color==="#282a2b"||color==="#343c40"){metalness=.27;roughness=.43;}
      else if(color==="#ece6d8"){roughness=.3;}
    }
    const key = `${color}/${roughness}/${metalness}`;
    if (!this.materials.has(key))
      this.materials.set(
        key,
        new THREE.MeshStandardMaterial({ color, roughness, metalness }),
      );
    return this.materials.get(key)!;
  }
  mesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    roughness = 0.7,
    metalness = 0,
  ) {
    const key = `b/${w}/${h}/${d}`;
    if (!this.geometries.has(key))
      this.geometries.set(key, new THREE.BoxGeometry(w, h, d));
    const length=Math.max(w,d);
    const wall=h>2.64 && length>2.4 && Math.min(w,d)<.33 && !metalness;
    const wood=h<.24 && w>1.27 && d>.42 && d<1.24 && y>.28 && this.isTimber(color);
    const finish=wall ? textured(this,"plaster",color,Math.max(1,length/2.7),h/2.7)
      : wood ? textured(this,"oak",color) : this.material(color, roughness, metalness);
    const mesh=this.mesh(parent,this.geometries.get(key)!,finish,x,y,z);
    if(wall||wood)mesh.userData.paintable=true;
    return mesh;
  }
  private isTimber(color:string){
    const hex=parseInt(color.slice(1),16),r=hex>>16,g=hex>>8&255,b=hex&255;
    return r>100 && r>g*1.21 && g>b*1.12;
  }
  cylinder(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    height: number,
    color: string,
  ) {
    const key = `c/${top}/${bottom}/${height}`;
    if (!this.geometries.has(key))
      this.geometries.set(
        key,
        new THREE.CylinderGeometry(top, bottom, height, 16),
      );
    return this.mesh(
      parent,
      this.geometries.get(key)!,
      this.material(color),
      x,
      y,
      z,
    );
  }
  sphere(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    radius: number,
    color: string,
  ) {
    const key = `s/${radius}`;
    if (!this.geometries.has(key))
      this.geometries.set(key, new THREE.SphereGeometry(radius, 16, 12));
    return this.mesh(
      parent,
      this.geometries.get(key)!,
      this.material(color),
      x,
      y,
      z,
    );
  }
  group(parent: THREE.Object3D, x: number, z: number, rotation = 0) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotation;
    parent.add(group);
    return group;
  }
  texture(
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    draw(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  sign(
    parent: THREE.Object3D,
    text: string,
    subtext: string,
    width: number,
    height: number,
    x: number,
    y: number,
    z: number,
    dark = false,
    company = false,
  ) {
    const map = this.texture(768, 384, (ctx) => {
      ctx.fillStyle = dark ? "#263b32" : "#eeede5";
      ctx.fillRect(0, 0, 768, 384);
      ctx.fillStyle = dark ? "#d6f293" : "#263b32";
      ctx.font = '700 82px "DM Sans Variable", sans-serif';
      if (company) this.paintCompany(ctx,384,104,680,155);
      else ctx.fillText(text, 45, 155, 680);
      ctx.font = '550 34px "DM Sans Variable", sans-serif';
      ctx.fillText(subtext, 48, 222, 680);
      ctx.strokeStyle = dark ? "#657963" : "#bdc4b8";
      ctx.beginPath();
      ctx.moveTo(48, 264);
      ctx.lineTo(715, 264);
      ctx.stroke();
    });
    return this.mesh(
      parent,
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map, roughness: 0.95 }),
      x,
      y,
      z,
    );
  }
  monitor(parent:THREE.Group,x:number,y:number,z:number,index:number,arm=false) {
    display(this,parent,x,y,z,arm);
    const panel=this.mesh(parent,this.geometry("monitor-panel",()=>new THREE.PlaneGeometry(.78,.45)),
      workstationScreen(this,index%4),x,y+.51,z+.035);
    panel.name="Monitor glass";
    panel.castShadow=false;
    panel.userData.part="keep";
  }
  chair(parent: THREE.Object3D, x: number, z: number, color = "#4c6062") {
    return taskChair(this,parent,x,z,color);
  }
  mug(parent: THREE.Object3D, x: number, y: number, z: number) {
    // Preserve the foot, grip and lip used by the coffee pickup animation.
    const cup=this.geometry("ceramic",()=>{
      const section=[[0,5],[44,5],[48,7],[51,11],[54,23],[60,121],[61,151],
        [60,157],[58,159],[56,158],[55,156],[55,146],[54,113],[48,29],[44,18],[0,18]];
      return new THREE.LatheGeometry(section.map(([r,h])=>new THREE.Vector2(r/1000,h/1000)),32);
    });
    const glaze=this.material("#eee4d3",.28);
    const vessel=this.mesh(parent,cup,glaze,x,y,z);
    vessel.userData.part="keep";
    const handle=this.geometry("mug-handle",()=>{
      const path=[[.052,.122],[.089,.128],[.108,.111],[.109,.088],[.094,.065],[.051,.049]];
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(([a,b])=>new THREE.Vector3(a,b,0))),22,.0095,8);
    });
    this.mesh(parent,handle,glaze,x,y,z).userData.part="keep";
    const coffee=this.geometry("coffee-surface",()=>new THREE.LatheGeometry([
      new THREE.Vector2(0,.14),new THREE.Vector2(.05,.14),new THREE.Vector2(.055,.143)
    ].reverse(),32));
    this.mesh(parent,coffee,this.material("#371e11",.17),x,y,z).userData.part="keep";
  }
  desk(parent:THREE.Object3D,x:number,z:number,index:number,dual=false,standing=false) {
    const group=this.group(parent,x,z);
    const y=standing ? 1.16 : .86;
    const wood=dual ? "#bc9065" : "#c09569";
    const top=furnishing(this,group).soft([0,y-.035,0],[1.65,.07,.84],wood,.009,"body");
    this.finishWorktop(top,wood,1.65,.84);
    top.name="Desktop";
    deskFrame(this,group,y,standing);
    if(dual){
      dualMount(this,group,y);
      for(const s of [-1,1]){
        const panel=this.group(group,s*.405,-.18,-s*.19);
        panel.name=s===1?"Right display":"Left display";
        this.monitor(panel,0,y,0,index+(s>0?2:0),true);
      }
    }else this.monitor(group,0,y,-.18,index);
    keyboard(this,group,y-.04);
    deskMouse(this,group,y);
    const coaster=this.cylinder(group,-.65,y+.003,.069,.086,.085,.006,"#83553a");
    coaster.userData.part="keep";
    this.mug(group,-.65,y+.001,.069);
    const chair=standing ? undefined : this.chair(group,0,.87,index%2?"#50534a":"#42484a");
    if(chair)chair.userData.moving=true;
    group.traverse(node=>{
      if(node instanceof THREE.Mesh && node.material.map && !node.material.transparent)
        node.userData.deskSurface=true;
    });
    return {group,standing,chair};
  }
  plant(parent: THREE.Object3D, x: number, z: number, size = 1) {
    const group = this.group(parent, x, z);
    group.userData.part="keep";
    group.scale.setScalar(size);
    this.cylinder(group, 0, 0.24, 0, 0.25, 0.18, 0.45, "#d5c6ac");
    this.cylinder(group, 0, 0.47, 0, 0.23, 0.23, 0.02, "#544b34");
    this.cylinder(group,0,.442,0,.261,.259,.039,"#beab8d");
    this.leaves(group);
  }
  server(parent: THREE.Object3D, x: number, z: number, level = 1) {
    const group = this.group(parent, x, z);
    this.box(group, 0, 1, 0, 0.72, 2, 0.8, "#29343b", 0.45, 0.35);
    this.box(group, 0, 1.02, 0.41, 0.61, 1.85, 0.025, "#131e23");
    for (let i = 0; i < 9; i++) {
      this.box(
        group,
        0,
        0.2 + i * 0.19,
        0.44,
        0.55,
        0.145,
        0.03,
        "#47515a",
        0.4,
        0.5,
      );
      for (let j = 0; j < 6; j++)
        this.box(
          group,
          -0.16 + j * 0.053,
          0.2 + i * 0.19,
          0.46,
          0.02,
          0.082,
          0.008,
          "#242e36",
        );
      const led = this.box(
        group,
        0.23,
        0.2 + i * 0.19,
        0.468,
        0.023,
        0.018,
        0.01,
        "#a9e88e",
      );
      const mat = new THREE.MeshStandardMaterial({
        color: "#a9e88e",
        emissive: "#9ae78a",
        emissiveIntensity: 1.4,
      });
      led.material = mat;
      this.leds.push(led);
    }
    if (level > 1) {
      const second = group.clone();
      second.position.x += 0.86;
      parent.add(second);
    }
    return group;
  }
  coffee(parent: THREE.Object3D, x: number, z: number, kitchen = false, cabinet = "#849083", counter = "#dad6c8", fullBar = false) {
    const group = this.group(parent, x, z);
    this.box(group, 0, 0.45, 0, 1.65, 0.9, 0.7, cabinet).userData.part="body";
    this.box(group, 0, 0.93, 0, 1.74, 0.07, 0.8, counter).userData.part="detail";
    for (const a of [-0.52, 0, 0.52]) {
      this.box(group, a, 0.43, 0.36, 0.49, 0.78, 0.025, cabinet).userData.part="body";
      this.box(group, a, 0.73, 0.39, 0.16, 0.018, 0.03, "#455047");
    }
    coffeeMaker(this, group, fullBar);
    if (kitchen) {
      this.box(group, 1.22, 0.97, -0.02, 0.72, 1.94, 0.74, "#d6d7ce", 0.3, 0.5);
      this.box(group, 0.92, 1.02, 0.37, 0.025, 0.55, 0.045, "#69756e");
    }
    return group;
  }
  sofa(parent: THREE.Object3D, x: number, z: number, color = "#b16d45") {
    const group = this.group(parent, x, z);
    for (const a of [-0.92, 0.92])
      for (const b of [-0.32, 0.32])
        this.cylinder(group, a, 0.12, b, 0.04, 0.03, 0.22, "#564335");
    const {soft,wire}=furnishing(this,group);
    const cushion=(at:THREE.Vector3Tuple,size:THREE.Vector3Tuple,shade:string,r:number,part="body")=>{
      const m=soft(at,size,shade,r,part);
      m.material=this.upholstery(shade,Math.max(size[0],size[2])*2.6,Math.max(size[1],size[2])*2.6);
      return m;
    };
    cushion([0,.37,0],[2.1,.36,.85],color,.071);
    for(const side of [-1,1]){
      cushion([side*.495,.793,-.358],[.984,.705,.214],color,.076).rotation.x=-.081;
      cushion([side,.634,0],[.198,.46,.87],color,.071);
      const cx=side*.45;
      cushion([cx,.581,.061],[.882,.168,.669],"#b88866",.072,"detail");
      // Rolled piping follows the seat corners and tilted back cushion.
      wire([[cx-.44,.603,.19],[cx-.427,.603,.352],[cx-.359,.603,.394],
        [cx,.603,.396],[cx+.359,.603,.394],[cx+.427,.603,.352],[cx+.44,.603,.19]],.006,"#935632");
      const bx=side*.495;
      wire([[bx-.491,.756,-.353],[bx-.482,1.07,-.381],[bx-.399,1.14,-.384],
        [bx,1.144,-.384],[bx+.399,1.14,-.384],[bx+.482,1.07,-.381],[bx+.491,.756,-.353]],.006,color);
    }
    const pillow=soft([-.65,.85,-.1],[.36,.37,.13],"#d3cbaa",.062,"detail","woven");
    pillow.rotation.set(-.22,.12,.2);
    const bolster=soft([.673,.853,-.097],[.372,.379,.169],"#435e56",.082,"detail","woven");
    bolster.rotation.set(-.26,-.14,-.27);
    return group;
  }
  meeting(parent: THREE.Object3D, x: number, z: number, surface = "#b29b79") {
    const group = this.group(parent, x, z);
    const kit=furnishing(this,group);
    const top=kit.soft([0,.8,0],[1.8,.08,1.1],surface,.022,"body");
    this.finishWorktop(top,surface,1.8,1.1);
    for (const a of [-0.6, 0.6])
      this.box(group, a, 0.4, 0, 0.075, 0.8, 0.6, "#535d56");
    this.chair(group, -0.5, 0.9);
    this.chair(group, 0.5, 0.9);
    const c = this.chair(group, 0, -0.9);
    c.rotation.y = Math.PI;
    kit.book(.066,.84,.159,.31,"#5b4640");
    kit.potted(-.664,.84,-.312,.93);
    this.mug(group,.6,.835,.15);
    return group;
  }
  storage(parent: THREE.Object3D, x: number, z: number) {
    const group = this.group(parent, x, z);
    for (const a of [-0.65, 0.65])
      this.box(group, a, 0.95, 0, 0.035, 1.9, 0.58, "#535f58", 0.5, 0.5);
    for (let i = 0; i < 4; i++) {
      this.box(group, 0, 0.12 + i * 0.56, 0, 1.38, 0.04, 0.64, "#918d7c");
      for (let j = 0; j < 2; j++) {
        this.box(
          group,
          -0.35 + j * 0.68,
          0.34 + i * 0.56,
          0,
          0.52,
          0.38,
          0.49,
          i % 2 ? "#b79768" : "#a4a18d",
        );
        this.box(
          group,
          -0.35 + j * 0.68,
          0.37 + i * 0.56,
          0.25,
          0.18,
          0.09,
          0.005,
          "#e0d8bd",
        );
      }
    }
    return group;
  }
  dispose(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    // Include cached skin sheets even when the last employee has left the room.
    const materials = new Set<THREE.Material>(this.materials.values());
    const textures = new Set<THREE.Texture>();
    root.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          materials.add(material);
          for (const value of Object.values(material))
            if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    this.onTextureReady=undefined;
    releaseSurfaces(this);
    this.scans.dispose();
    this.furnitureLoads.length=0;
    this.skinLoads.clear();
    this.materials.clear();
    this.geometries.clear();
  }
}
