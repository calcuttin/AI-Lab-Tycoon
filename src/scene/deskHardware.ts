import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, chrome, ivory, type XYZ } from "./furnishing";
import { workstationScreen } from "./workstationScreens";

const black="#181b1c", graphite="#35393b", nickel="#92958f";

// Work in the plane of the desk with all sockets, clamps and accessories
// referenced to the finished top, independent of seat height or rotation.
export function dualMount(o:OfficeObjects,g:THREE.Group,h:number){
  const mount=o.group(g,0,0);
  mount.position.y=h;
  mount.name="Twin monitor arm";
  mount.userData.part="keep";
  const {soft,wire}=furnishing(o,mount);
  soft([0,.015,-.364],[.159,.03,.107],ink,.009);
  soft([0,-.037,-.42],[.117,.11,.014],black,.004);
  soft([0,-.083,-.392],[.117,.017,.07],graphite,.004);
  o.cylinder(mount,0,.152,-.362,.027,.027,.263,nickel);
  for(const s of [-1,1]){
    const a:XYZ=[0,.223+.026*s,-.362], b:XYZ=[s*.207,.306,-.35], end:XYZ=[s*.397,.49,-.285];
    function arm(start:XYZ,stop:XYZ,w:number){
      const from=new THREE.Vector3(...start),to=new THREE.Vector3(...stop);
      const bar=soft(from.clone().lerp(to,.5).toArray(),[w,from.distanceTo(to),.042],graphite,.009);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.sub(from).normalize());
    }
    arm(a,b,.04);arm(b,end,.054);
    for(const [x,y,z] of [a,b,end]){
      o.cylinder(mount,x,y,z,.034,.034,.056,black).rotation.x=Math.PI/2;
      o.cylinder(mount,x,y,z-.029,.013,.013,.005,chrome).rotation.x=Math.PI/2;
    }
    soft([s*.398,.503,-.255],[.096,.125,.077],black,.012);
    const connector=soft([s*.51,.437,-.237],[.026,.02,.042],black,.003);
    connector.rotation.y=-s*.19;
    wire([[s*.51,.437,-.253],[s*.337,.346,-.316],[s*.212,.251,-.382],
      [s*.047,.158,-.39],[s*.021,.036,-.405],[s*.025,-.018,-.43],[s*.042,-.098,-.358]],.006,black);
  }
}

export function monitorBar(o:OfficeObjects,g:THREE.Group,y:number,camera:boolean){
  const {soft,box,ring}=furnishing(o,g);
  soft([0,y+.763,-.018],[.069,.062,.055],black,.008);
  if(camera){
    soft([0,y+.806,.019],[.154,.061,.053],graphite,.019);
    soft([0,y+.806,.046],[.145,.05,.004],black,.002);
    ring(0,y+.806,.051,.021,.003,nickel).material=o.material(nickel,.25,.75);
    for(const [r,z,c] of [[.019,.051,"#19313b"],[.011,.053,"#090e11"]] as const){
      const optic=o.cylinder(g,0,y+.806,z,r,r,.004,c);
      optic.rotation.x=Math.PI/2;optic.material=o.material(c,.12,.32);
    }
    box(.05,y+.805,.049,.009,.004,.003,ivory).material=o.glow("#98d3b4");
  }else{
    soft([0,y+.786,.013],[.066,.022,.121],graphite,.006);
    soft([0,y+.757,.036],[.042,.046,.009],ink,.004);
    const bar=o.cylinder(g,0,y+.797,.067,.019,.019,.548,ink);
    bar.rotation.z=Math.PI/2;bar.material=o.material(graphite,.34,.56);
    for(const s of [-1,1])o.cylinder(g,.275*s,y+.797,.067,.021,.021,.012,black).rotation.z=Math.PI/2;
    box(0,y+.78,.072,.509,.006,.016,ivory).material=o.glow("#ffebbf");
  }
}

// A compact clamshell. The keys use one printed plane, with the trackpad,
// hinge and brushed casing modelled separately from the emissive LCD.
export function notebook(o:OfficeObjects,g:THREE.Group,y:number){
  const laptop=o.group(g,.565,-.117,-.29);
  laptop.position.y=y;laptop.name="Open laptop";laptop.userData.part="keep";
  const {soft}=furnishing(o,laptop);
  const alloy=o.material("#888e91",.34,.67);
  soft([0,.009,0],[.361,.018,.239],chrome,.008).material=alloy;
  soft([0,.018,.062],[.121,.002,.072],"#555c60",.001);
  soft([0,.019,.062],[.117,.002,.069],chrome,.001).material=alloy;
  soft([0,.018,-.043],[.301,.004,.114],black,.002);
  const keys=o.sharedMaterial("laptop-keyboard",()=>{
    const map=o.texture(768,300,c=>{
      c.fillStyle="#111315";c.fillRect(0,0,768,300);
      for(let row=0;row<6;row++){
        const count=[15,14,14,13,12,8][row];
        for(let j=0;j<count;j++){
          const space=row===5&&j===3;
          const w=row===5?51.2:768/count;
          const x=j*w+(row===5&&j>3?w*7:0);
          c.fillStyle="#383b3f";c.beginPath();c.roundRect(x+3,row*50+3,space?w*8-6:w-6,43,6);c.fill();
          if(!space){
            c.fillStyle="#d4d7d8";c.font="16px monospace";
            c.fillText(["1234567890-=+←","QWERTYUIOP[]","ASDFGHJKL;","ZXCVBNM,./","⌃⌘⌥ ↑←↓→","⌃⌥⌘  ⌘⌥"][row][j]??"·",x+17,31+row*50);
          }
        }
      }
    });
    map.anisotropy=6;return new THREE.MeshStandardMaterial({map,roughness:.52});
  });
  const print=o.mesh(laptop,o.geometry("notebook-keys",()=>new THREE.PlaneGeometry(.294,.108)),keys,0,.0203,-.043);
  print.rotation.x=-Math.PI/2;print.castShadow=false;
  o.cylinder(laptop,0,.021,-.113,.009,.009,.305,ink).rotation.z=Math.PI/2;
  const lid=o.group(laptop,0,-.114);
  lid.position.y=.02;lid.rotation.x=-.27;
  furnishing(o,lid).soft([0,.114,0],[.36,.23,.012],ink,.006);
  const screen=o.mesh(lid,o.geometry("notebook-lcd",()=>new THREE.PlaneGeometry(.337,.201)),
    workstationScreen(o,4),0,.114,.0067);
  screen.castShadow=false;
  o.sphere(lid,0,.221,.006,.0026,"#44464b");
  const {wire}=furnishing(o,g);
  soft([-.184,.01,-.084],[.025,.009,.015],ink,.003);
  wire([[.41,y+.01,-.25],[.306,y+.008,-.291],[.22,y+.008,-.358],[.205,y-.04,-.358]],.0045,black);
  o.cylinder(g,.205,y+.001,-.358,.027,.027,.004,ink);
}

export function deskMouse(o:OfficeObjects,g:THREE.Group,y:number){
  const {soft}=furnishing(o,g);
  soft([.478,y+.003,.226],[.252,.006,.225],"#393f3d",.003,"keep","woven");
  const mouse=o.group(g,.461,.226,-.116);
  mouse.position.y=y+.006;mouse.userData.part="keep";
  mouse.name="Wireless mouse";
  // Continuous tapered shell. The split and roller follow the crown, so
  // there are no flat buttons hovering over a curved palm rest.
  const shell=o.geometry("mouse-shell",()=>{
    const points:number[]=[],faces:number[]=[];
    const count=32;
    for(const [j,[r,h]] of [[.89,0],[1,.009],[.994,.018],[.94,.026],[.81,.033],[.6,.039],[.31,.043],[.01,.044]].entries()){
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count;
        const arc=(n:number)=>Math.sign(n)*Math.abs(n)**.82;
        const z=r*arc(Math.cos(a));
        const x=r*arc(Math.sin(a))*(.039+.003*z-.003*Math.cos(z*5));
        points.push(x,h*(1+.27*z-.19*z*z),.066*z+.012*(1-r));
        if(j>0){
          const u=i+(j-1)*count,v=(i+1)%count+(j-1)*count;
          faces.push(u,v,u+count,v,v+count,u+count);
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    return geo;
  });
  o.mesh(mouse,shell,o.material("#4b5053",.46,.17),0,0,0);
  const kit=furnishing(o,mouse);
  kit.wire([[0,.0446,.01],[0,.042,-.009],[0,.037,-.024],[0,.029,-.041],
    [0,.021,-.056],[0,.014,-.065],[0,.009,-.066]],.001,black);
  kit.soft([0,.035,-.025],[.014,.004,.032],black,.002).rotation.x=-.42;
  o.cylinder(mouse,0,.034,-.025,.012,.012,.009,"#161719").rotation.z=Math.PI/2;
  o.cylinder(mouse,0,.034,-.025,.0123,.0123,.002,nickel).rotation.z=Math.PI/2;
  kit.soft([0,.044,.018],[.003,.001,.005],chrome,.0005);

}

export function deskFrame(o:OfficeObjects,desk:THREE.Group,y:number,standing:boolean){
  const {soft,box}=furnishing(o,desk);
  for(const s of [-1,1]){
    const x=s*.723;
    soft([x,y-.096,0],[.083,.051,.735],graphite,.009,"base");
    if(standing){
      soft([x,.065,0],[.113,.058,.782],graphite,.014,"base");
      for(const z of [-.33,.33])o.cylinder(desk,x,.028,z,.038,.038,.041,black);
      soft([x,.364,0],[.091,.575,.116],ink,.011,"base");
      soft([x,.647,0],[.096,.038,.119],black,.007);
      soft([x,.839,0],[.074,.376,.094],"#52585a",.008,"base");
      soft([x,1.019,0],[.065,.097,.083],nickel,.006).material=o.material(nickel,.32,.61);
    }else{
      for(const z of [-.313,.313]){
        const leg=soft([x,.393,z],[.054,.707,.054],graphite,.006,"base");
        leg.material=o.material("#343637",.44,.38);
        o.cylinder(desk,x,.035,z,.03,.029,.045,black);
        const screw=o.cylinder(desk,x,.702,z+Math.sign(z)*.027,.007,.007,.004,chrome);
        screw.rotation.x=Math.PI/2;
      }
    }
  }
  box(0,y-.102,-.251,1.415,.063,.071,ink,"base");
  box(0,y-.157,-.332,1.301,.045,.125,graphite,"base");
  for(const s of [-1,1])box(s*.577,y-.119,-.34,.039,.092,.116,graphite);
  if(standing){
    soft([0,.05,.756],[1.14,.029,.774],"#373a38",.014,"detail","woven");
    soft([.563,y-.082,.395],[.202,.053,.069],ink,.009);
    soft([.563,y-.083,.431],[.185,.038,.008],black,.004);
    furnishing(o,desk).label(.546,y-.082,.436,.084,.031,"116",black,"#97d2db");
    for(const s of [-1,1])box(.619,y-.083+s*.008,.438,.017,.004,.003,ivory);
  }
}

// The drawer chest stays on the floor. Only the slim case and cable tray
// rise with the top on a sit/stand frame.
export function deskStorage(o:OfficeObjects,desk:THREE.Group,y:number,drawers:boolean,tower:boolean){
  const {soft,wire}=furnishing(o,desk);
  if(drawers){
    const cart=o.group(desk,.482,-.047);
    cart.name="Rolling pedestal";
    const kit=furnishing(o,cart);
    kit.soft([0,.383,0],[.336,.571,.488],"#383c3d",.013,"base");
    kit.soft([0,.672,0],[.342,.019,.493],graphite,.008,"base");
    for(const s of [-1,1])for(const a of [-1,1]){
      o.cylinder(cart,s*.134,.079,a*.191,.036,.036,.032,black).rotation.z=Math.PI/2;
      kit.box(s*.134,.099,a*.191,.042,.043,.047,ink);
    }
    for(const [h,height] of [[.226,.241],[.426,.145],[.578,.145]]){
      kit.soft([0,h,.249],[.32,height,.019],"#454849",.006,"base");
      kit.soft([0,h+height/2-.033,.259],[.115,.02,.007],black,.003);
      kit.box(0,h+height/2-.025,.265,.119,.005,.01,graphite);
    }
    o.cylinder(cart,.127,.627,.263,.011,.011,.006,chrome).rotation.x=Math.PI/2;
  }
  const computer=o.group(desk,-.507,-.105);
  computer.position.y=y-.162;computer.userData.part="keep";
  computer.name="Suspended computer";
  const pc=furnishing(o,computer);
  const depth=tower?.426:.347, height=tower?.474:.319;
  const front=depth/2;
  pc.soft([0,-height/2,0],[.213,height,depth],graphite,.012);
  pc.soft([0,-height/2,front],[.202,height-.014,.014],black,.006);
  pc.box(0,-height-.013,0,.26,.022,depth+.019,graphite);
  pc.box(-.121,-height/2+.024,0,.017,height+.089,.174,graphite);
  pc.box(-.076,.064,0,.105,.04,.161,graphite);
  if(tower){
    for(const h of [-.164,-.347]){
      const fan=o.group(computer,0,front+.012);
      fan.position.y=h;
      o.cylinder(fan,0,0,0,.088,.088,.01,"#0f1214").rotation.x=Math.PI/2;
      const kit=furnishing(o,fan);
      kit.ring(0,0,.006,.085,.004,"#505654");
      for(let j=0;j<7;j++){
        const pivot=o.group(fan,0,0);
        pivot.rotation.z=j*2*Math.PI/7;
        furnishing(o,pivot).box(.006,.045,.006,.026,.068,.005,"#44494a").rotation.z=.29;
      }
      o.cylinder(fan,0,0,.011,.029,.029,.01,graphite).rotation.x=Math.PI/2;
    }
    const grille=o.mesh(computer,o.geometry("intake",()=>new THREE.PlaneGeometry(.193,.386)),o.material(ink),0,-.255,front+.034);
    grille.castShadow=false;
    grille.material=o.sharedMaterial("tower grille",()=>{
      const map=o.texture(128,128,c=>{
        c.fillStyle="#222729";c.fillRect(0,0,128,128);
        c.globalCompositeOperation="destination-out";
        for(let i=0;i<16;i++)for(let j=0;j<16;j++){
          c.beginPath();c.arc(i*8+4,j*8+4,3.13,0,Math.PI*2);c.fill();
        }
      });
      map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,4);
      return new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.53,metalness:.33});
    });
  }else{
    for(let j=0;j<7;j++)pc.box(0,-.112-j*.025,front+.008,.167,.007,.004,"#484b4b");
  }
  o.cylinder(computer,.069,-.036,front+.008,.012,.012,.007,nickel).rotation.x=Math.PI/2;
  pc.box(-.057,-.037,front+.01,.027,.004,.002,ivory).material=o.glow("#90c5b5");
  for(const x of [0,.029])pc.box(x,-.038,front+.01,.017,.006,.003,graphite);
  wire([[-.512,y-.253,-.103-front],[-.39,y-.31,-.362],[-.307,y-.178,-.354],[-.186,y-.164,-.362]],.006,black);
  wire([[.603,y-.157,-.381],[.677,y*.54,-.329],[.716,.135,-.358],[.681,.068,-.323],[.55,.054,-.326]],.007,ink);
  soft([.519,.061,-.33],[.177,.047,.075],graphite,.007);
}

// One contact layer per layout. Tiny feet and cables otherwise fall below
// the office shadow map's resolution, especially in a tower cutaway.
export function desktopContacts(o:OfficeObjects,desk:THREE.Group,h:number,kind:string,home:boolean,lamp:boolean){
  const material=o.sharedMaterial(["desk contacts",kind,home,lamp].join("/"),()=>{
    const map=o.texture(768,384,c=>{
      c.scale(768/1.65,384/.84);c.translate(.825,.42);
      function foot(x:number,z:number,w:number,d:number,yaw=0){
        c.save();c.translate(x,z);c.rotate(-yaw);
        c.beginPath();
        if(w===d)c.arc(0,0,w/2,0,Math.PI*2);
        else c.roundRect(-w/2,-d/2,w,d,.007);
        // A narrow occlusion rim plus a much softer, displaced penumbra.
        c.fillStyle="#20190f";
        c.shadowColor="rgba(0,0,0,.65)";c.shadowBlur=6;c.fill();
        c.shadowColor="rgba(0,0,0,.33)";c.shadowBlur=24;
        c.shadowOffsetX=5;c.shadowOffsetY=-4;c.fill();c.restore();
      }
      foot(-.026,.22,.516,.192);
      foot(.478,.226,.252,.225);
      foot(-.65,.069,.169,.169);
      if(kind==="basic_desks"||kind==="pod_workstations")foot(0,-.18,.298,.183);
      else foot(0,-.364,.155,.103);
      if(kind==="basic_desks")foot(.565,-.117,.357,.235,-.29);
      if(kind!=="dev_workstations")foot(.718,.254,.09,.09);
      if(home)foot(-.436,.247,.176,.117);
      if(lamp)foot(-.68,-.25,.239,.239);
    });
    map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,transparent:true,roughness:1,envMapIntensity:0,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  });
  const shade=o.mesh(desk,o.geometry("desk contacts",()=>new THREE.PlaneGeometry(1.65,.84)),material,0,h+.00035,0);
  shade.rotation.x=-Math.PI/2;
  shade.userData.part="keep";
  shade.name="Desktop contact shadows";
  shade.castShadow=shade.receiveShadow=false;
  shade.raycast=()=>{};
}
