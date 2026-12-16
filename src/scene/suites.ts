import {BoxGeometry, MeshStandardMaterial, PlaneGeometry, type Group} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import type {OfficeObjects} from "./officeObjects";
import {furnishing, ink, ivory, brass, walnut, chrome} from "./furnishing";
import {display} from "./furnitureGeometry";
import {textured} from "./surfaceMaps";

// Print fine marks on the actual surface. Reuse each design across floors
// and across differently sized devices without adding geometry per letter.
type Print=(ctx:CanvasRenderingContext2D)=>void;
function print(o:OfficeObjects,g:Group,key:string,draw:Print,w:number,h:number,
  x:number,y:number,z:number,lit=false){
  const material=o.sharedMaterial("suite/"+key,()=>{
    const map=o.texture(768,432,draw);
    map.anisotropy=4;
    return new MeshStandardMaterial(lit?
      {map,emissiveMap:map,emissive:"#ffffff",emissiveIntensity:.48,roughness:.29}:
      {map,roughness:.81});
  });
  const face=o.mesh(g,o.geometry("suite-print",()=>new PlaneGeometry()),material,x,y,z);
  face.scale.set(w,h,1);
  face.castShadow=false;
  face.userData.part="keep";
  return face;
}

const roadmap:Print=c=>{
  c.fillStyle="#172933";c.fillRect(0,0,768,432);
  c.fillStyle="#65ceb7";c.fillRect(43,40,35,7);
  c.font="bold 18px sans-serif";c.fillText("PRODUCT   /   REVIEW",91,50);
  c.fillStyle="#f6f1e7";c.font="bold 43px sans-serif";c.fillText("Release plan",42,108);
  for(let i=0;i<4;i++){
    c.fillStyle="#31444c";c.fillRect(205+130*i,150,1,222);
    c.fillStyle="#b1c4c3";c.font="18px sans-serif";c.fillText("Week "+(i+1),216+130*i,166);
    c.fillStyle="#f6f1e7";c.font="bold 21px sans-serif";
    c.fillText(["Research","Design","Build","Launch"][i],43,207+i*49);
    c.fillStyle=["#93b1cc","#89c5b5","#38b49f","#efb76c"][i];
    c.fillRect(216+[0,61,172,382][i],189+i*49,[109,153,249,107][i],21);
  }
};

const keys:Print=c=>{
  c.fillStyle="#434649";c.fillRect(0,0,768,432);
  for(let row=0;row<6;row++){
    const count=row===5?10:14;
    const gap=3,unit=760/(row===5?15:14);
    for(let i=0;i<count;i++){
      const x=5+(i+(row===5&&i>3?5:0))*unit,y=6+70*row;
      c.fillStyle="#171b1e";c.fillRect(x,y,unit*(row===5&&i===3?6:1)-gap,65);
      if(row===5&&i===3)continue;
      c.fillStyle="#dededc";c.fillRect(x+9,y+12,i%3===0?15:9,4);
    }
  }
};

function laptop(o:OfficeObjects,g:Group,x:number,y:number,z:number,yaw:number){
  const pc=o.group(g,x,z,yaw);
  pc.position.y=y;
  pc.userData.part="keep";
  const {soft,box}=furnishing(o,pc);
  soft([0,.009,0],[.388,.018,.26],chrome,.007);
  box(0,.019,.072,.144,.002,.09,"#777d7e");
  box(0,.02,.072,.14,.002,.086,chrome);
  print(o,pc,"keyset",keys,.36,.122,0,.019,-.047).rotation.x=-Math.PI/2;
  o.cylinder(pc,0,.017,-.12,.01,.01,.314,ink).rotation.z=Math.PI/2;
  const lid=o.group(pc,0,-.12);
  lid.position.y=.016;
  lid.rotation.x=-.205;
  const bezel=furnishing(o,lid);
  bezel.soft([0,.121,0],[.388,.242,.013],"#646d6f",.006);
  bezel.box(0,.121,.007,.38,.235,.003,ink);
  print(o,lid,"release",roadmap,.365,.205,0,.121,.009,true);
  bezel.box(0,.231,.009,.008,.005,.002,"#62767b");
}

function notes(o:OfficeObjects,g:Group,x:number,y:number,z:number,yaw:number){
  const pad=o.group(g,x,z,yaw);
  pad.position.y=y;
  pad.userData.part="keep";
  const {box}=furnishing(o,pad);
  box(0,.003,0,.263,.006,.183,"#41554e");
  box(0,.011,0,.256,.01,.179,ivory);
  print(o,pad,"notes",c=>{
    c.fillStyle="#fcf3df";c.fillRect(0,0,768,432);
    c.fillStyle="#c76449";c.fillRect(69,0,2,432);
    for(let i=0;i<10;i++){
      c.fillStyle="#b4c3c3";c.fillRect(0,59+i*38,768,2);
      if(i>5)continue;
      c.strokeStyle="#384970";c.lineWidth=4;
      c.beginPath();
      for(let j=0;j<32-i*3;j++){
        const a=j*1.83+i;
        c.lineTo(102+j*16+6*Math.sin(a),48+i*38+9*Math.sin(a*1.65));
      }
      c.stroke();
    }
  },.254,.177,0,.0165,0).rotation.x=-Math.PI/2;
  const pen=o.group(pad,.026,.04,-.29);
  const shaft=furnishing(o,pen);
  shaft.box(0,.022,0,.149,.01,.01,ink);
  shaft.box(-.079,.022,0,.011,.009,.009,brass);
  shaft.box(.056,.029,0,.033,.003,.005,brass);
}

function visitorChair(o:OfficeObjects,g:Group,x:number,z:number,yaw:number){
  const chair=o.group(g,x,z,yaw);
  const {soft,box}=furnishing(o,chair);
  soft([0,.456,0],[.533,.139,.472],"#b9a98f",.057,"detail","woven");
  soft([0,.72,.209],[.525,.487,.108],"#c3b398",.049,"detail","woven").rotation.x=.13;
  box(0,.379,0,.506,.037,.417,walnut);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      box(s*.261,.344,t*.18,.035,.642,.039,walnut).rotation.x=-t*.09;
      box(s*.261,.015,t*.209,.036,.031,.04,brass);
    }
    soft([s*.261,.656,0],[.049,.038,.46],walnut,.011);
    box(s*.261,.36,0,.025,.034,.377,walnut);
  }
}

export function meetingSuite(o:OfficeObjects,g:Group,area:Group,conference:boolean,level:number){
  const {box,glass,potted,label,wire,ring,soft}=furnishing(o,g);
  o.contact(g,0,0,2.61,2.38);
  const h=2.316;
  const builtIn=area.userData.fixture==="meeting" || area.userData.enclosed;
  if(!builtIn){
    box(0,.019,0,2.46,.038,2.437,"#857e6f","base","woven");
    for(const s of [-1,1]){
      const x=s*1.214;
      for(const t of [-1,1])box(x,h/2,t*1.163,.072,h,.074,ink,"base");
      for(const y of [.083,h-.06])box(x,y,0,.072,.105,2.337,ink,"base");
      if(conference){
        glass(x,h/2,0,.027,h-.124,2.291);
        for(const z of [-1.09,1.09])for(const y of [.214,2.087])
          box(x,y,z,.046,.092,.118,chrome);
      }else{
        box(x,1.155,0,.058,2.183,2.276,"#797966","body","woven");
        for(const z of [-.544,0,.544])box(x,1.156,z,.063,2.145,.009,"#504f44");
        box(s*1.106,h-.066,0,.189,.074,2.246,ink,"base");
        box(s*1.086,h-.112,0,.043,.019,1.965,ivory).material=o.glow("#ffecc9");
      }
      box(0,h-.04,s*1.177,2.428,.088,.083,ink,"base");
    }
  }
  if(conference){
    if(!builtIn)glass(0,1.152,-1.173,2.385,2.24,.036);
    const table=soft([0,.805,0],[1.845,.066,1.037],"#c59a72",.012,"body");
    o.finishWorktop(table,"#c59a72",1.845,1.037);
    box(0,.764,0,1.803,.017,.992,"#885834","detail");
    for(const x of [-.719,.719]){
      box(x,.742,0,.122,.03,.909,ink,"base");
      box(x,.067,0,.074,.051,.848,ink,"base");
      for(const s of [-1,1]){
        box(x,.41,s*.33,.057,.688,.062,ink,"base").rotation.x=-s*.176;
        box(x,.039,s*.391,.066,.021,.058,"#373935");
      }
    }
    box(0,.72,0,1.44,.072,.115,ink,"base");
    for(const x of [-.5,.5]){
      o.chair(g,x,.899,ink);
      o.chair(g,x,-.899,ink).rotation.y=Math.PI;
    }
    // A tabletop microphone patched through the grommet into the tray.
    const mic=o.group(g,0,0);
    mic.userData.part="keep";
    o.cylinder(mic,0,.855,0,.106,.119,.034,ink);
    o.cylinder(mic,0,.878,0,.085,.106,.015,"#41474a");
    ring(0,.876,0,.101,.003,chrome).rotation.x=Math.PI/2;
    const live=ring(0,.886,0,.059,.003,ink);
    live.rotation.x=Math.PI/2;
    live.material=o.glow("#83e5be");
    wire([[.022,.855,-.096],[.118,.843,-.139],[.109,.845,-.204],[.081,.844,-.224]],.004,ink);
    o.cylinder(mic,.081,.84,-.224,.033,.033,.005,ink);
    o.mug(mic,-.737,.833,-.266);
    potted(.622,.839,-.211,.731);
    const wall=o.group(g,0,builtIn?-.539:0);
    wall.userData.part="keep";
    const av=furnishing(o,wall);
    av.soft([-.247,1.729,-1.117],[1.558,.869,.062],ink,.014);
    av.box(-.247,1.729,-1.084,1.519,.831,.006,ink).material=o.material("#14181b",.16,.17);
    av.box(-.247,1.247,-1.097,.766,.065,.09,ink);
    av.box(-.247,1.247,-1.051,.735,.05,.006,"#5a6062","keep","mesh");
    av.box(-.247,2.173,-1.111,.087,.037,.067,ink);
    av.soft([-.247,2.211,-1.095],[.148,.064,.075],ink,.023);
    o.sphere(wall,-.247,2.211,-1.057,.02,"#546566");
    // Dry-erase board with a shallow tray, marker caps and draft flow.
    av.box(.844,1.724,-1.123,.569,.865,.032,chrome);
    av.box(.844,1.724,-1.106,.546,.842,.013,"#f2f0e7");
    av.box(.844,1.307,-1.068,.545,.02,.085,chrome);
    for(let i=0;i<3;i++){
      const x=.667+.151*i;
      av.box(x,1.329,-1.056,.124,.021,.019,ivory);
      av.box(x+.048,1.329,-1.056,.034,.023,.021,["#28475d",ink,"#b04029"][i]);
      av.box(x,1.936-i*.087,-1.098,.127,.102,.005,["#edd79d","#d8e1c7","#efc192"][i]).rotation.z=.06-i*.078;
      av.box(x,1.936-i*.087,-1.094,.076,.005,.003,"#726953");
    }
    const chart=print(o,wall,"release",roadmap,1.51,.824,-.247,1.729,-1.08,true);
    chart.name="Presentation";
    o.animate(chart,()=>{chart.visible=live.visible=!!area.userData.inUse;});
  }else{
    box(0,h/2,-1.162,2.391,2.284,.072,"#686952","body","woven");
    for(let i=-1;i<=1;i++)box(i*.602,1.148,-1.122,.008,2.157,.01,"#474837");
    box(0,2.267,-.941,2.382,.075,.423,ink,"base");
    box(0,2.22,-.92,.64,.024,.348,ink,"keep","mesh");
    for(let i=0;i<9;i++)box(0,2.207,-1.066+i*.036,.605,.009,.01,"#4b5051");
    const ledge=soft([0,.803,-.057],[2.377,.082,.674],"#b98751",.012,"detail");
    o.finishWorktop(ledge,"#b98751",2.377,.674);
    for(const x of [-.5,.5])o.chair(g,x,.746,"#737758");
    box(0,1.558,-1.114,.537,.157,.024,ink);
    label(0,1.558,-1.101,.517,.139,"QUIET ZONE",ink,ivory);
    box(0,.846,-.202,.34,.006,.102,ink);
    for(const x of [-.104,0,.104])box(x,.85,-.201,.08,.003,.048,"#555a5b");
    for(const s of [-1,1]){
      box(s*1.145,.733,-.064,.082,.062,.58,ink,"base");
      box(s*1.145,.611,-.245,.062,.274,.064,ink,"base");
      glass(s*.943,1.136,1.152,.458,2.187,.026);
      box(s*.719,1.135,1.142,.032,2.194,.046,ink);
      for(const y of [.87,1.26])box(s*.791,y,1.182,.03,.03,.072,chrome);
      for(const y of [.246,2.003])box(s*1.142,y,1.152,.11,.084,.056,chrome);
      box(s*.791,1.064,1.219,.029,.467,.036,ink);
    }
    potted(-.982,.844,-.114,.84);
  }
  const top=conference?.838:.844;
  const mug=o.group(g,.782,.15);
  mug.userData.part="keep";
  o.mug(mug,0,top-.005,0);
  notes(o,g,.387,top,.114,-.134);
  if(level>1)laptop(o,g,-.492,top,.078,-.06);
}

export function executive(o:OfficeObjects,g:Group,level:number){
  const {box,soft,glass,book,potted}=furnishing(o,g);
  box(0,.021,0,3.053,.042,2.424,"#a69a86","base","woven");
  glass(-1.52,1.114,-.136,.032,2.214,2.053);
  for(const z of [-1.138,.879])box(-1.52,1.11,z,.052,2.224,.054,ink);
  for(const y of [.104,2.189])box(-1.52,y,-.132,.055,.056,2.038,ink);
  const desk=soft([0,.829,-.065],[2.047,.062,.8],walnut,.011,"body");
  o.finishWorktop(desk,"#76462c",2.047,.8);
  box(0,.786,-.065,1.961,.025,.731,"#40291e");
  box(0,.435,.261,1.801,.678,.058,walnut,"body","wood");
  box(0,.072,.221,1.906,.068,.084,"#453533","base");
  for(const s of [-1,1]){
    box(s*.93,.409,-.053,.107,.73,.717,walnut,"body","wood");
    box(s*.878,.443,.292,.007,.692,.006,brass);
    box(s*1.413,.043,0,.013,.003,2.232,"#786a56");
    box(0,.043,s*1.114,2.836,.003,.013,"#786a56");
    visitorChair(o,g,s*.58,.833,s*.18);
  }
  const seat=o.chair(g,0,-.845,"#40372f");
  seat.rotation.y=Math.PI;
  // The padding follows the back rake, leaving the original seat and
  // caster positions aligned with the review animation.
  for(let j=0;j<5;j++){
    const pad=soft([0,.67+j*.128,-1.039-j*.023],[.459,.132,.081],"#503f32",.031,"detail");
    pad.rotation.x=-.167;
  }
  soft([0,.864,-.092],[.831,.008,.491],"#8a6549",.003);
  box(0,.869,-.092,.816,.004,.48,"#45352c");
  laptop(o,g,.048,.871,-.135,Math.PI);
  book(-.677,.86,.066,.346,"#485453");
  book(-.689,.914,.056,.291,ivory);
  const kit=o.group(g,-.637,-.247);
  kit.userData.part="keep";
  o.cylinder(kit,0,.929,0,.051,.048,.138,ink);
  o.cylinder(kit,0,.997,0,.053,.053,.007,brass);
  o.cylinder(kit,0,1.001,0,.047,.047,.002,"#1b1714");
  for(let i=0;i<4;i++)o.cylinder(kit,-.028+.018*i,1.021,.009*Math.cos(i),.006,.006,.162,
    [brass,walnut,ink,chrome][i]).rotation.z=.22-i*.133;
  // Cantilever light, weighted foot and swivelling brass head.
  box(.723,.871,.108,.201,.022,.124,brass);
  box(.723,1.114,.108,.017,.482,.021,brass);
  box(.622,1.353,.108,.478,.024,.067,brass);
  box(.62,1.339,.108,.435,.008,.053,ivory).material=o.glow("#ffe3ac");
  box(.723,1.348,.109,.043,.043,.077,"#785430");
  box(.723,1.348,.151,.018,.018,.009,brass);
  potted(.856,.861,-.241,.867);
  // The bookcase opens towards the chair and towards the visitors. Keep
  // its matching wood panels together as one paintable, textured draw.
  const shelving=o.geometry("executive-shelving",()=>mergeGeometries([
    new BoxGeometry(.039,2.151,1.363).translate(1.551,1.117,-.559),
    ...[-1.211,-.176].map(z=>new BoxGeometry(.38,2.151,.043).translate(1.355,1.117,z)),
    new BoxGeometry(.037,2.151,.261).translate(1.182,1.117,-.024),
    new BoxGeometry(.412,.045,1.363).translate(1.368,2.177,-.559),
    ...Array.from({length:5},(_,i)=>new BoxGeometry(.407,.042,1.363).translate(1.367,.097+i*.411,-.559)),
  ]));
  const cabinet=o.mesh(g,shelving,o.sharedMaterial("executive-walnut",()=>textured(o,"oak",walnut)),0,0,0);
  cabinet.userData.part="base";
  cabinet.userData.paintable=true;
  for(let j=0;j<5;j++){
    const y=.118+j*.411;
    box(1.367,y-.025,.122,.41,.039,.009,"#9a6b46");
    if(j===3)potted(1.363,y,-.017,1.08);
    else for(let k=0;k<4;k++){
      const h=.217+.043*((k+j)%3);
      const x=1.244+k*.078;
      box(x,y+h/2,-.017,.068,h,.208,[ink,ivory,"#445755","#b8734a"][(k+j)%4]);
      box(x,y+h*.77,.089,.048,.009,.004,brass);
    }
    if(j<2){
      box(1.188,y+.184,-.696,.034,.361,.975,walnut,"body","wood");
      box(1.161,y+.255,-.696,.033,.022,.165,brass);
    }else{
      for(let k=0;k<2;k++)book(1.34,y+k*.054,j===3?-.88:-.48,.263,
        [ivory,"#485453","#8d533d"][k]);
    }
  }
  if(level>1){
    glass(0,1.152,-1.218,3.09,2.288,.034);
    for(const x of [-1.508,0,1.51])box(x,1.146,-1.217,.04,2.29,.055,brass);
    potted(-1.239,.039,-.918,1.87);
  }
}

export function welcome(o:OfficeObjects,g:Group,area:Group,lobby:boolean,level:number,wide:boolean){
  const {box,soft,potted,book}=furnishing(o,g);
  o.contact(g,0,0,2.62,1.49);
  const stone=lobby?"#82786c":"#c9a887";
  box(0,.554,0,2.316,.867,.731,stone,"body",lobby?"stone":"wood");
  box(0,.061,0,2.186,.122,.67,ink,"base");
  box(0,.995,0,2.299,.016,.706,"#514538");
  box(0,1.029,0,2.442,.054,.824,lobby?stone:ivory,"detail","stone");
  if(lobby){
    box(0,.081,.336,2.171,.078,.019,ivory).material=o.glow("#ffe5ab");
    box(0,.129,.367,2.298,.012,.007,brass);
    box(.814,.56,.367,.651,.846,.01,"#392519");
    for(let i=0;i<11;i++)box(.511+i*.06,.56,.388,.034,.846,.039,walnut,"detail");
    box(.479,.56,.377,.018,.845,.019,brass);
  }else{
    box(-.32,.826,.389,1.487,.443,.054,ivory,"detail","stone");
    box(-.32,.595,.38,1.465,.014,.026,brass);
  }
  // Standoffs keep the player-named plaque flush to the selected finish.
  const panelZ=lobby?.385:.431;
  box(-.314,.804,panelZ-.015,1.204,.309,.031,brass);
  const plaque=o.sign(g,o.companyName,lobby?"VISITOR CHECK-IN":"RECEPTION",1.18,.288,
    -.314,.804,panelZ+.002,true,true);
  plaque.castShadow=false;
  const pc=o.group(g,-.38,.027,Math.PI);
  pc.scale.setScalar(.694);pc.position.y=1.056;
  pc.userData.part="keep";
  display(o,pc,0,0,0);
  print(o,pc,"reception",c=>{
    c.fillStyle="#efece4";c.fillRect(0,0,768,432);
    c.fillStyle="#203b36";c.fillRect(0,0,768,98);
    c.fillStyle="#f9f2dc";c.font="bold 38px sans-serif";c.fillText("Visitor log",34,61);
    c.fillStyle="#cce2b5";c.font="bold 20px sans-serif";c.fillText("RECEPTION",593,54);
    for(let j=0;j<5;j++){
      const y=150+56*j;
      c.fillStyle="#c6cdc2";c.fillRect(32,y+13,700,2);
      c.fillStyle="#263b32";c.font="24px sans-serif";
      c.fillText(["Interview","Delivery","Guest","Interview","Delivery"][j],37,y);
      c.fillText(["Design","Office","Engineering","Operations","Office"][j],321,y);
      c.fillStyle=j===0?"#cc965c":"#5c9982";c.fillRect(641,y-18,67,16);
    }
  },.78,.45,0,.51,.035,true);
  soft([-.378,1.067,-.252],[.354,.022,.144],ink,.01);
  print(o,g,"keyset",keys,.336,.124,-.378,1.079,-.252).rotation.set(-Math.PI/2,0,Math.PI);
  soft([-.669,1.074,-.248],[.061,.036,.103],ink,.017);
  potted(.966,1.056,.016,1.32);
  notes(o,g,.211,1.056,.108,-.116);
  // Visitors can see the badge stock. Leave the other side clear for
  // the employee standing at the existing welcome position.
  box(-.913,1.064,.208,.226,.016,.135,brass);
  for(const s of [-1,1])box(-.913,1.092,.208+s*.06,.226,.047,.012,brass);
  box(-.913,1.103,.207,.193,.052,.086,ivory);
  box(-.913,1.13,.231,.191,.003,.018,"#3c655b");
  if(wide){
    for(const s of [-1,1]){
      const x=s*2.26;
      box(x,.011,.067,1.301,.022,2.602,"#b7a990","base","woven");
      for(const end of [-1,1])visitorChair(o,g,x,.054+end*.829,s*(end===1?.744:Math.PI-.744));
      const table=o.group(g,x,.066);
      table.userData.part="keep";
      o.cylinder(table,0,.248,0,.067,.188,.459,brass);
      o.cylinder(table,0,.469,0,.325,.325,.017,brass);
      const top=o.cylinder(table,0,.502,0,.343,.343,.049,walnut);
      top.userData.part="detail";
      o.finishWorktop(top,"#76462c",.686,.686);
      potted(x+s*.134,.527,.038,.94);
      book(x-s*.123,.527,.086,.249,"#405557");
      book(x-s*.114,.581,.077,.224,ivory);
      o.contact(g,x,.035,1.494,2.79);
    }
  }
  if(level>1){
    box(.592,1.066,.168,.198,.02,.186,chrome);
    box(.592,1.18,.137,.078,.213,.026,chrome);
    const mount=o.group(g,.592,.171);
    mount.position.y=1.266;
    mount.rotation.x=-.335;
    mount.userData.part="keep";
    const tablet=furnishing(o,mount);
    tablet.soft([0,0,0],[.235,.308,.035],ink,.017);
    tablet.box(0,0,.018,.205,.266,.004,"#254c48");
    tablet.label(0,.011,.021,.192,.063,"CHECK IN","#254c48","#daf4c1");
    const dot=o.sphere(mount,0,-.077,.021,.012,ivory);
    const ready=o.glow("#7eefa7"),waiting=o.glow("#ffc868");
    o.animate(dot,()=>{dot.material=area.userData.inUse?ready:waiting;});
  }
}
