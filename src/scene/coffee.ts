import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { surfaceMaps, textured } from "./surfaceMaps";
import type { OfficeObjects } from "./officeObjects";

const black = "#272422", iron = "#403e38", porcelain = "#f1dfbf";
const top = .965;
type Point = [number, number, number];

function rounded(o: OfficeObjects, g: THREE.Group, at: Point, size: Point, color: string, radius = .018) {
  const mesh = o.mesh(g, new RoundedBoxGeometry(...size, 2, radius), o.material(color, .32, .12), ...at);
  // The office batcher treats BoxGeometry subclasses as sharp, unit cubes.
  mesh.userData.unbatched = true;
  return mesh;
}

function pipe(o: OfficeObjects, g: THREE.Group, path: Point[], radius: number, color: string) {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
  return o.mesh(g, new THREE.TubeGeometry(curve, 16, radius, 7), o.material(color, .38), 0, 0, 0);
}

function turned(o: OfficeObjects, g: THREE.Group, x: number, z: number, profile: [number,number][], mat: THREE.Material) {
  return o.mesh(g, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32), mat, x, 0, z);
}

// Seed the grain so the worktop, stoneware and brushed metal stay the same
// between floor edits and a change of lighting.
function finish(o: OfficeObjects, kind: "steel" | "oak" | "ceramic" | "plaster") {
  if(kind==="steel")return textured(o,"steel","#d5cbbc");
  if(kind==="plaster")return textured(o,"plaster","#dbc6aa",2,2);
  const wood=kind==="oak";
  let seed = 938;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const w = wood ? 512 : 256, h = 256;
  const map = o.texture(w,h, ctx => {
    ctx.fillStyle=wood?"#ac7650":"#f1dfc8";
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<3400;i++) {
      ctx.fillStyle = rand() < .55 ? "rgba(50,26,9,.16)" : "rgba(255,238,200,.22)";
      ctx.fillRect(rand()*w,rand()*h,(wood ? 48 : 2)*rand()+.4,rand()*1.5);
    }
    if (wood) {
      ctx.strokeStyle = "rgba(60,31,15,.45)";
      ctx.lineWidth=2;
      for (const [x,y] of [[109,196],[121,192],[350,154]]) {
        ctx.beginPath(); ctx.arc(x,y,19,.3,5.8); ctx.stroke();
      }
      for(let i=0;i<85;i++) {
        ctx.fillStyle = i%3 ? "#d5a578" : "#67422c";
        ctx.fillRect(rand()*w,h-rand()*5,rand()*10,rand()*4);
      }
    }
  });
  return new THREE.MeshStandardMaterial({...surfaceMaps(o,wood?"oak":"plaster"),map,
    roughness:wood?.63:.42,bumpScale:wood?.003:.00024});
}

function steam(o: OfficeObjects, parent: THREE.Group, x: number, y: number, z: number) {
  // Soft cross-section, narrow at the cup, spreading and fading on ascent.
  const map = o.texture(96,192,ctx => {
    for(let i=0;i<192;i++) {
      const t = i/192, mid=48+Math.sin(8*t)*17*(1-t), r=4+24*(1-t);
      const grad = ctx.createLinearGradient(mid-r,0,mid+r,0);
      grad.addColorStop(0,"#fff0");
      grad.addColorStop(.5,"rgba(255,250,240,"+Math.sin(Math.PI*t)+")");
      grad.addColorStop(1,"#fff0");
      ctx.fillStyle=grad;
      ctx.fillRect(0,i,96,1);
    }
  });
  const shape=new THREE.PlaneGeometry(.16,.3);
  for (let i=0;i<2;i++) {
    const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    mat.forceSinglePass=true;
    const wisp=o.mesh(parent,shape,mat,x,y,z);
    wisp.name="Coffee vapor";
    wisp.castShadow=wisp.receiveShadow=false;
    wisp.raycast=()=>{};
    o.animate(wisp,time=>{
      const t=(time*.46+.22+i*.5)%1;
      wisp.position.set(x+.035*Math.sin(t*5+i)*t,y+.05+.20*t,z);
      wisp.rotation.y=.25+i*.83+.4*Math.sin(time*.65);
      wisp.rotation.z=.17*Math.sin(t*6+i);
      wisp.scale.set(.6+t,.33+t,1);
      mat.opacity=.55*Math.sin(Math.PI*t);
    });
  }
}

function cup(o: OfficeObjects, parent: THREE.Group, x:number, z:number, mat:THREE.Material, yaw:number, stripe=false) {
  const g=o.group(parent,x,z,yaw);
  turned(o,g,0,0,[[0,0],[.055,0],[.063,.009],[.072,.129],[.069,.134],[.063,.133],[.059,.082],[0,.082]],mat);
  pipe(o,g,[[.064,.105,0],[.102,.103,0],[.111,.064,0],[.098,.031,0],[.062,.028,0]],.009,mat instanceof THREE.MeshStandardMaterial && !mat.map ? "#484539" : porcelain);
  o.cylinder(g,0,.113,0,.064,.06,.004,"#351e11");
  if (stripe) turned(o,g,0,0,[[.071,.095],[.072,.106]],o.material("#233351",.36));
}

// Shared by the upgrade, kitchen islands and player-built kitchens.
export function coffeeMaker(o: OfficeObjects, parent: THREE.Group, fullBar = false) {
  const bar = o.group(parent,0,0);
  bar.position.y=top;
  bar.userData.part="keep";
  const maker=o.group(bar,fullBar ? -.055 : -.37,-.05);
  maker.name="Drip brewer";
  const glass = new THREE.MeshStandardMaterial({color:"#d2e6dc",transparent:true,opacity:.24,roughness:.16,depthWrite:false});
  const steel=finish(o,"steel"), stone=finish(o,"ceramic");
  // Thin rolled rims and reflected strips of window light keep the edge
  // of the glass visible where it passes in front of a light surface.
  function glassware(vessel:THREE.Group, radius:number, shoulder:number, neck:number, lid:number) {
    const rim=o.material("#bfb499",.19,.24);
    for (const [r,y] of [[radius,.011],[neck,lid-.013]]) {
      const bead=o.mesh(vessel,new THREE.TorusGeometry(r,.005,6,32),rim,0,y,0);
      bead.rotation.x=Math.PI/2;
      bead.castShadow=false;
    }
    for (const a of [-.79,.94]){
      const edge=o.group(vessel,0,0,a);
      pipe(o,edge,[[0,.016,radius],[0,shoulder*.86,radius],[0,shoulder,radius],[0,lid-.019,neck]],
        a<0?.004:.002,"#f0e6cd").castShadow=false;
    }
  }
  rounded(o,maker,[0,.038,0],[.387,.076,.464],black,.03);
  rounded(o,maker,[0,.284,-.149],[.358,.54,.158],black,.031);
  rounded(o,maker,[0,.453,-.043],[.379,.216,.344],black,.03);
  rounded(o,maker,[0,.554,-.013],[.39,.038,.417],"#191a18");
  const z=.054;
  turned(o,maker,0,z,[[0,.34],[.169,.34],[.187,.356],[.187,.54],[.175,.56],[0,.56]],o.material("#161412",.28));
  turned(o,maker,0,z,[[.187,.362],[.189,.365],[.189,.526],[.187,.53]],steel);
  o.cylinder(maker,0,.331,z,.088,.068,.024,black);
  o.cylinder(maker,0,.077,z,.154,.156,.016,iron);
  // The glass pot has a flared belly, a metal collar, and a separate
  // coffee surface. The handle mounts at the neck and lower band.
  const pot=o.group(maker,0,z,.56);
  turned(o,pot,0,0,[[.118,.087],[.142,.103],[.142,.192],[.129,.239],[.102,.282]],glass).castShadow=false;
  turned(o,pot,0,0,[[.119,.086],[.136,.1],[.136,.182],[0,.182]],o.material("#351b0d",.17));
  turned(o,pot,0,0,[[.125,.088],[.144,.096],[.144,.111]],steel);
  o.cylinder(pot,0,.279,0,.119,.107,.019,black);
  pipe(o,pot,[[-.095,.277,0],[-.172,.264,0],[-.2,.136,0],[-.133,.112,0]],.022,black);
  for(const a of [-.66,.6]) {
    const reflection=o.group(pot,0,0,a);
    pipe(o,reflection,[[0,.117,.142],[0,.188,.142],[0,.234,.131],[0,.259,.117]],.0035,"#e6d9bc").castShadow=false;
  }
  const indicator=o.cylinder(maker,0,.04,.234,.012,.012,.005,black);
  indicator.rotation.x=Math.PI/2;
  indicator.material=o.glow("#ff9030");
  const drop=o.sphere(maker,0,.317,z,.006,"#663111");
  drop.name="Coffee drip";
  o.animate(drop,t=>{
    const f=(t*1.35+.23)%1;
    drop.position.y=.319-.033*f*f;
    drop.scale.setScalar(Math.sin(Math.PI*f));
    drop.scale.y*=1.7;
  });
  const mx=fullBar ? -.29 : -.031;
  cup(o,bar,mx,.242,stone,.35);
  steam(o,bar,mx,.13,.242);
  if (!fullBar) return;

  cup(o,bar,-.683,.164,o.material("#464439",.4),-.62);
  cup(o,bar,.313,.175,stone,.4,true);
  const jar=o.group(bar,-.476,-.112);
  turned(o,jar,0,0,[[.1,0],[.113,.017],[.113,.245],[.094,.264],[.094,.29]],glass).castShadow=false;
  glassware(jar,.113,.245,.094,.272);
  o.cylinder(jar,0,.092,0,.105,.105,.179,"#512d19");
  o.cylinder(jar,0,.293,0,.102,.102,.043,"#a57340");
  for(let i=0;i<19;i++) {
    const a=i*2.4, r=Math.sqrt(i/19)*.092;
    o.sphere(jar,r*Math.sin(a),.179+.006*Math.cos(4*a),r*Math.cos(a),.019,i%3?"#492215":"#693c21").scale.z=.63;
  }
  const tools=o.group(bar,.266,-.189);
  o.cylinder(tools,0,.082,0,.068,.054,.164,porcelain);
  for(let i=0;i<5;i++){
    const spoon=o.group(tools,0,0,i*2.4);
    const color=i<3?"#b4885b":iron;
    o.cylinder(spoon,.037,.161,0,.005,.006,.199,color).rotation.z=-.23;
    o.sphere(spoon,.061,.269,0,.018,color).scale.set(.69,1.45,.44);
  }
  const jug=o.group(bar,.617,-.127,-.21);
  turned(o,jug,0,0,[[.109,.003],[.116,.015],[.116,.291],[.089,.322],[.089,.354]],glass).castShadow=false;
  o.cylinder(jug,0,.353,0,.098,.098,.035,porcelain);
  glassware(jug,.116,.291,.089,.34);
  const water=o.cylinder(jug,0,.102,0,.11,.108,.201,"#8b9e9d");
  water.material=new THREE.MeshStandardMaterial({color:"#809c9b",transparent:true,opacity:.47,depthWrite:false,roughness:.17});
  water.castShadow=false;
  pipe(o,jug,[[.114,.274,0],[.174,.257,0],[.174,.118,0],[.115,.095,0]],.012,"#bbbbb0");
  const bowl=o.group(bar,.676,.148);
  o.cylinder(bowl,0,.05,0,.132,.077,.1,"#784229");
  const paper = new THREE.CylinderGeometry(.14,.06,.137,48,1,true);
  const points=paper.getAttribute("position");
  for(let i=0;i<points.count;i+=2) {
    points.setXYZ(i,points.getX(i)*.89,points.getY(i),points.getZ(i)*.89);
  }
  paper.computeVertexNormals();
  o.mesh(bowl,paper,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,color:"#dab184"}),0,.122,0);
  // Under-object shading survives on floors outside the shadow camera.
  const shade=o.group(bar,0,0);
  shade.position.y=-.01;
  for(const [x,d,w] of [[-.055,-.05,.66],[-.476,-.112,.33],[.617,-.127,.31],[.676,.148,.3],[-.29,.242,.23],[-.683,.164,.23],[.313,.175,.23]])
    o.contact(shade,x,d,w,w*.88);
}

function pothos(o: OfficeObjects, g: THREE.Group, underShelf: boolean) {
  const plant=o.group(g,-.704,-.207);
  plant.position.y=1.849;
  if (underShelf) plant.scale.setScalar(.82);
  plant.userData.part="keep";
  o.cylinder(plant,0,.099,0,.139,.106,.198,"#ac5b38");
  o.cylinder(plant,0,.192,0,.146,.145,.043,"#c5784a");
  o.cylinder(plant,0,.213,0,.129,.127,.006,"#432b1d");
  // Folded, heart-shaped blades on trailing stems.
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute("position",new THREE.Float32BufferAttribute([
    0,0,0, -.038,.015,0, -.061,-.012,0, -.056,-.062,.01, 0,-.151,.008,
    .056,-.062,.01, .061,-.012,0, .038,.015,0, 0,-.06,.026,
  ],3));
  leaf.setIndex([0,1,8,1,2,8,2,3,8,3,4,8,4,5,8,5,6,8,6,7,8,7,0,8]);
  leaf.computeVertexNormals();
  const foliage=["#54712e","#799039","#37562a"].map(color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}));
  for(const side of [-1,1]){
    const vine=o.group(plant,0,0);
    const path:Point[]=[[0,.21,0],[side*.081,.272,.108],[side*.131,.196,.17]];
    for(let i=0;i<(side===1?7:10);i++){
      const pos:Point=[side*(.145+.035*Math.sin(i)),.144-i*.087,.186+i*.007];
      path.push(pos);
      const blade=o.mesh(vine,leaf,foliage[(i+1+side)%3],...pos);
      blade.rotation.set(-.38+.29*Math.sin(i*8),.68*Math.cos(i*2), (i%2?1:-1)*(.48+.51*Math.cos(i)));
      blade.scale.setScalar(.91+.19*Math.cos(i*3));
    }
    pipe(o,vine,path,.006,"#5c6931");
    o.animate(vine,t=>{vine.rotation.z=.022*Math.sin(t*.7+side);});
  }
  for(let i=0;i<7;i++){
    const a=i*2.4;
    const blade=o.mesh(plant,leaf,foliage[i%3],.09*Math.cos(a),.235,.09*Math.sin(a));
    blade.rotation.set(-1.7+.45*Math.cos(i),-a,0,"YXZ");
  }
}

function reminder(o:OfficeObjects, g:THREE.Group) {
  const pin=o.group(g,.457,-.34);
  pin.position.y=1.507;
  pin.rotation.z=.064;
  pin.userData.part="keep";
  const paper=o.texture(384,256,ctx=>{
    ctx.fillStyle="#ffeed7";
    ctx.fillRect(0,0,384,256);
    ctx.fillStyle="#3e3027";
    ctx.textAlign="center";
    ctx.font='bold 64px "Bradley Hand", "Segoe Print", cursive';
    ctx.fillText("COFFEE >",192,113,340);
    ctx.fillText("RUNWAY",192,196,319);
  });
  o.mesh(pin,new THREE.BoxGeometry(.415,.277,.005),new THREE.MeshStandardMaterial({map:paper}),0,0,0);
  for(const s of [-1,1]) o.box(pin,s*.134,.131,.006,.059,.103,.004,"#dabb80").rotation.z=-s*.18;
}

function towel(o:OfficeObjects,g:THREE.Group) {
  // One folded fabric surface wrapping around the front lip.
  const folds = [[.142,.971],[.33,.971],[.396,.97],[.411,.961],[.418,.933],[.421,.823],[.424,.704]];
  const cloth=new THREE.PlaneGeometry(.248,.5,24,folds.length-1);
  const pos=cloth.getAttribute("position");
  for(let i=0;i<pos.count;i++) {
    const [z,y]=folds[Math.floor(i/25)], x=pos.getX(i);
    const pleat=.012*(1+Math.cos(102*x)+.36*Math.sin(155*x));
    pos.setXYZ(i,x,y+(y>.95?pleat:.014*Math.sin(x*30)),z+(y>.95?0:pleat));
  }
  cloth.computeVertexNormals();
  const map=o.texture(128,128,ctx=>{
    ctx.fillStyle="#f0e6d4";
    ctx.fillRect(0,0,128,128);
    ctx.fillStyle="#3f5577";
    for (const x of [11,16,20,105,109,114]) ctx.fillRect(x,0,2,128);
    ctx.fillRect(0,121,128,2);
  });
  o.mesh(g,cloth,new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide}),.521,0,.001);
}

export function garageBench(o:OfficeObjects,g:THREE.Group,level:number,trim:string,night:boolean) {
  g.name="Garage coffee bench";
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,part="keep")=>{
    const b=o.box(g,x,y,z,w,h,d,color);
    b.userData.part=part;
    return b;
  };
  const wood=finish(o,"oak");
  const height=level===3?2.52:level===2?2.25:1.87;
  const board=box(0,1.39,-.377,1.8,.86,.056,"#d4b895");
  board.material=finish(o,"plaster");
  for(const s of [-1,1]){
    const x=s*.887;
    box(x,height/2,-.376,.069,height,.07,iron,"base");
    box(x,.45,.34,.066,.9,.064,iron,"base");
    for(let j=0;j<10;j++) box(x,1.01+j*.084,-.339,.021,.042,.004,"#151613");
    for(const y of [.186,.878]){
      box(0,y,s*.34,1.8,.073,.06,iron,"base");
      box(x,y,0,.053,.073,.69,iron,"base");
      const rivet=o.cylinder(g,x,y,.377,.014,.014,.01,"#ab9c83");
      rivet.rotation.x=Math.PI/2;
      rivet.userData.part="keep";
    }
    box(s*.847,1.707,-.237,.024,.264,.024,iron,"base").rotation.x=.78;
  }
  const worktop = box(0,.933,0,1.89,.064,.8,"#b27348","detail");
  worktop.material=wood;
  worktop.name="Coffee worktop";
  for(const mesh of g.children) if(mesh instanceof THREE.Mesh && mesh.material===wood) mesh.userData.paintable=true;
  box(0,.23,0,1.787,.039,.66,"#a97145","detail").material=wood;
  box(0,1.82,-.243,1.893,.058,.348,"#b27348","detail").material=wood;
  // A lidded tote and a taped box on the lower shelf.
  rounded(o,g,[-.439,.447,0],[.716,.394,.548],"#7d8178").userData.part="body";
  box(-.439,.648,0,.749,.054,.579,trim,"body");
  for(let i=0;i<5;i++) box(-.734+i*.147,.45,.276,.025,.331,.016,"#95978c","body");
  box(-.439,.554,.289,.245,.062,.014,iron);
  box(.373,.48,.014,.682,.46,.543,"#ae7b4e");
  box(.373,.48,.287,.108,.46,.003,"#dbb17b");
  box(.373,.711,.014,.108,.005,.543,"#dbb17b");
  box(.583,.525,.289,.175,.102,.004,porcelain);
  box(.583,.54,.292,.131,.013,.002,iron);
  for(let j=0;j<9;j++) box(.53+j*.012,.501,.292,j%2?.008:.004,.032,.002,iron);
  reminder(o,g);
  pothos(o,g,level===3);
  towel(o,g);
  coffeeMaker(o,g,true);
  box(0,1.775,-.121,1.52,.034,.059,iron,"base");
  box(0,1.752,-.121,1.485,.013,.04,porcelain).material=night ? o.glow("#ffdfaa") : o.material(porcelain);
  if(night) {
    const light=new THREE.PointLight("#ffbf75",.52,1.18,1.7);
    light.position.set(.076,1.721,-.078);
    g.add(light);
  }
  if(level>=2) {
    for(let j=0;j<4;j++){
      const x=-.287+j*.271;
      o.cylinder(g,x,1.987,-.23,.097,.092,.276,j%2?porcelain:"#784932").userData.part="detail";
      o.cylinder(g,x,2.139,-.23,.102,.102,.032,iron).userData.part="base";
      box(x,2.003,-.132,.108,.077,.008,"#f6d89b");
    }
    if(level===3){
      box(0,2.218,-.243,1.893,.058,.348,"#b27348","detail").material=wood;
      for(const x of [-.466,.032,.529]){
        box(x,2.372,-.237,.464,.25,.303,trim,"body");
        box(x,2.383,-.08,.174,.042,.016,iron);
      }
    }
  }
}
