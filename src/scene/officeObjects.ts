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
  staffMaterial() {
    return this.sharedMaterial("employee-fabric",employeeSurface);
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
  monitor(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    index: number,
  ) {
    display(this,parent,x,y,z);
    // Reuse the four code patterns across the floor.
    const key = "monitor/" + (index % 4);
    if (!this.materials.has(key)) {
      const map = this.texture(768, 448, (ctx) => {
        const variant=index%4;
        ctx.fillStyle = "#182027";
        ctx.fillRect(0,0,768,448);
        ctx.fillStyle = "#282f38";
        ctx.fillRect(0,0,768,27);ctx.fillRect(0,0,142,448);
        ctx.fillStyle="#20242a";ctx.fillRect(0,0,27,448);
        ctx.fillStyle="#357e83";ctx.fillRect(0,434,768,14);
        ctx.font="12px monospace";
        const files=["src","  app.tsx","  api.ts","  team.ts","  studio.ts","  assets","tests","README.md"];
        files.forEach((file,i)=>{
          ctx.fillStyle=i===variant+1?"#f6c990":"#9cacbd";
          ctx.fillText(file,36,41+i*20);
        });
        ctx.fillStyle="#dfe7ea";ctx.fillText(files[variant+1],154,18);
        const lines=["export function Office({ team, floor }) {","  const [active, setActive] = useState(0);",
          "  const staff = team.filter(person =>", "    person.floor === floor.id", "  );","",
          "  return (","    <Studio key={floor.id}>","      {staff.map(person => (",
          "        <Seat key={person.id}","          employee={person}","          onSelect={setActive} />",
          "      ))}","    </Studio>","  );","}","","// Sync the current workspace",
          "const floor = await loadOffice();","render(floor);"];
        ctx.font="14px monospace";
        for(let j=0;j<22;j++){
          const row=lines[(j+variant*4)%lines.length],y=49+j*18;
          ctx.fillStyle="#738491";ctx.fillText(String(j+1+variant*19),155,y);
          let left=190;
          for(const token of row.split(/(\W+)/)){
            ctx.fillStyle=/^(const|function|export|return|await)$/.test(token)?"#df9fbc":
              /^[A-Z]/.test(token)?"#f1c185":/^[a-z]/.test(token)?"#80c6bd":"#adb9ce";
            ctx.fillText(token,left,y);left+=ctx.measureText(token).width;
          }
          ctx.fillRect(680,y-9,row.length*1.37,2);
        }
      });
      const material = new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: "#a3d8d2",
        emissiveIntensity: 0.55,
        roughness: 0.25,
      });
      this.materials.set(key, material);
      this.animatedScreens.push(material);
    }
    this.mesh(
      parent,
      new THREE.PlaneGeometry(0.78, 0.45),
      this.materials.get(key)!,
      x,
      y + 0.51,
      z + 0.035,
    );
  }
  chair(parent: THREE.Object3D, x: number, z: number, color = "#4c6062") {
    return taskChair(this,parent,x,z,color);
  }
  mug(parent: THREE.Object3D, x: number, y: number, z: number) {
    this.cylinder(parent, x, y + 0.08, z, 0.064, 0.055, 0.15, "#ece6d8");
    this.cylinder(parent, x, y + 0.156, z, 0.052, 0.052, 0.006, "#403125");
    this.mesh(
      parent,
      this.geometry("mug-handle",()=>new THREE.TorusGeometry(0.04, 0.011, 8, 22)),
      this.material("#ece6d8"),
      x + 0.072,
      y + 0.09,
      z,
    );
    const lip=this.mesh(parent,this.geometry("mug-rim",()=>new THREE.TorusGeometry(.059,.005,6,28)),this.material("#ece6d8"),x,y+.155,z);
    lip.rotation.x=Math.PI/2;
  }
  desk(
    parent: THREE.Object3D,
    x: number,
    z: number,
    index: number,
    upgraded = false,
    standing = false,
  ) {
    const group = this.group(parent, x, z);
    const h = standing ? 1.12 : 0.82;
    if (!standing) for (const a of [-0.72, 0.72])
      for (const b of [-0.31, 0.31])
        this.box(group, a, h / 2, b, 0.045, h, 0.045, "#4b4b47", 0.4, 0.4);
    furnishing(this,group).box(0,h,0,1.65,.075,.84,upgraded?"#ba8d58":"#bb9466","body","wood").name="Desktop";
    this.monitor(group, upgraded ? -0.416 : 0, h + 0.04, -0.18, index);
    if (upgraded) {
      const second = this.group(group, 0.419, -0.13, -0.2);
      this.monitor(second, 0, h + 0.04, 0, index + 2);
    }
    keyboard(this,group,h);
    const {soft,box}=furnishing(this,group);
    soft([.48,h+.043,.236],[.247,.008,.227],"#374241",.004,"keep","woven");
    soft([.48,h+.068,.22],[.074,.042,.121],"#22282a",.02);
    for(const s of [-1,1])soft([.48+s*.018,h+.085,.199],[.034,.013,.066],"#3a3d3d",.006).rotation.x=-.128;
    this.cylinder(group,.48,h+.092,.203,.012,.012,.01,"#81827c").rotation.z=Math.PI/2;
    box(0,h-.03,.419,1.606,.007,.003,"#704728");
    this.mug(group, -0.65, h + 0.04, 0.069);
    // The PC rides in a bracket under the worktop, including standing desks.
    this.box(group, -.51, h-.54, -.17, .265, .04, .45, "#4b4b47", .4, .4);
    this.box(group, -.635, h-.285, -.17, .025, .505, .33, "#4b4b47", .4, .4);
    soft([-.51,h-.28,-.17],[.21,.48,.42],"#343d40",.014);
    for(let j=0;j<8;j++)box(-.51,h-.264-j*.028,.042,.161,.008,.006,"#191f24");
    this.cylinder(group,-.449,h-.081,.043,.014,.014,.008,"#949999").rotation.x=Math.PI/2;
    this.box(group, -.51, h-.13, .045, .12, .02, .007, "#7db9a5");
    const chair = standing ? undefined : this.chair(group, 0, 0.87, index % 2 ? "#62664f" : "#536b69");
    if (chair) chair.userData.moving = true;
    return { group, standing, chair };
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
    soft([0,.37,0],[2.1,.36,.85],color,.071,"body","woven");
    for(const side of [-1,1]){
      soft([side*.495,.793,-.358],[.984,.705,.214],color,.076,"body","woven").rotation.x=-.081;
      soft([side,.634,0],[.198,.46,.87],color,.071,"body","woven");
      const cx=side*.45;
      soft([cx,.581,.061],[.882,.168,.669],"#c28a5c",.072,"detail","woven");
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
    furnishing(this,group).soft([0,.8,0],[1.8,.08,1.1],surface,.022,"body","wood");
    for (const a of [-0.6, 0.6])
      this.box(group, a, 0.4, 0, 0.075, 0.8, 0.6, "#535d56");
    this.chair(group, -0.5, 0.9);
    this.chair(group, 0.5, 0.9);
    const c = this.chair(group, 0, -0.9);
    c.rotation.y = Math.PI;
    this.box(group, 0, 0.85, 0.1, 0.42, 0.02, 0.3, "#e1ded1");
    this.mug(group, 0.6, 0.85, 0.15);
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
    const materials = new Set<THREE.Material>();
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
    this.materials.clear();
    this.geometries.clear();
  }
}
