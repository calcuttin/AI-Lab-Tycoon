import type {Group} from "three";
import type {OfficeObjects} from "./officeObjects";
import {furnishing, ink, ivory, brass, walnut} from "./furnishing";

function visitorChair(o:OfficeObjects,g:Group,x:number,z:number,yaw:number){
  const chair=o.group(g,x,z,yaw);
  const {soft,box}=furnishing(o,chair);
  soft([0,.456,0],[.533,.139,.472],"#b9a98f",.057,"detail","woven");
  soft([0,.72,.209],[.525,.487,.108],"#c3b398",.049,"detail","woven").rotation.x=.13;
  for(const s of [-1,1]){
    for(const t of [-1,1])box(s*.261,.331,t*.18,.041,.666,.043,walnut).rotation.x=-t*.09;
    box(s*.261,.656,0,.044,.04,.46,walnut);
  }
}

export function meetingSuite(o:OfficeObjects,g:Group,area:Group,conference:boolean,level:number){
  const {box,glass,potted,label,wire}=furnishing(o,g);
  o.contact(g,0,0,2.61,2.38);
  const h=2.316;
  const builtIn=area.userData.fixture==="meeting" || area.userData.enclosed;
  if(!builtIn){
    box(0,.019,0,2.46,.038,2.437,"#857e6f","base","woven");
    for(const s of [-1,1]){
      const x=s*1.214;
      for(const t of [-1,1])box(x,h/2,t*1.163,.072,h,.074,ink,"base");
      for(const y of [.083,h-.06])box(x,y,0,.072,.105,2.337,ink,"base");
      if(conference)glass(x,h/2,0,.027,h-.124,2.291);
      else{
        box(x,1.155,-.134,.058,2.183,2.028,"#797966","body","woven");
        box(s*1.068,h-.102,-.108,.068,.035,1.832,ivory).material=o.glow("#ffecc9");
      }
      box(0,h-.04,s*1.177,2.428,.088,.083,ink,"base");
    }
  }
  if(conference){
    if(!builtIn)glass(0,1.152,-1.173,2.385,2.24,.036);
    box(0,.797,0,1.845,.082,1.037,"#bb9265","body","wood");
    for(const x of [-.719,.719])for(const z of [-.392,.392])
      box(x,.42,z,.056,.781,.062,ink,"base").rotation.z=.109*Math.sign(x);
    for(const x of [-.5,.5]){
      o.chair(g,x,.899,ink);
      o.chair(g,x,-.899,ink).rotation.y=Math.PI;
    }
    o.cylinder(g,.06,.868,0,.115,.125,.059,ink);
    wire([[.063,.847,-.029],[.183,.847,-.13],[.157,.847,-.222]],.006,ink);
    potted(.622,.839,-.211,.731);
    const wall=o.group(g,0,builtIn?-.539:0);
    const display=furnishing(o,wall);
    const screen=display.box(-.247,1.729,-1.117,1.558,.851,.062,ink);
    display.box(-.247,1.247,-1.097,.766,.065,.09,ink);
    display.soft([-.247,2.203,-1.095],[.148,.075,.075],ink);
    o.sphere(wall,-.247,2.198,-1.046,.026,"#546566");
    display.box(.844,1.724,-1.123,.569,.865,.032,ivory);
    for(let j=0;j<5;j++)display.box(.733+j*.055,1.712+j*.046,-1.095,.074,.013,.008,"#38677a").rotation.z=j*.26;
    const chart=o.group(wall,0,0);
    chart.name="Presentation";
    chart.userData.part="keep";
    const graph=furnishing(o,chart);
    graph.box(-.247,1.73,-1.072,1.507,.794,.021,"#243c40");
    for(let j=0;j<8;j++)graph.box(-.851+j*.156,1.495+j*.033,-1.055,.094,.159+j*.066,.018,j===7?"#ffd066":"#77b6ac");
    // Keep the display blank between meetings, including after batching.
    chart.traverse(m=>{m.userData.unbatched=true;});
    o.animate(screen,()=>{chart.visible=!!area.userData.inUse;});
  }else{
    box(0,h/2,-1.162,2.391,2.284,.072,"#686952","body","woven");
    box(0,2.22,-.92,.64,.043,.348,ink,"keep","mesh");
    box(0,.803,-.057,2.377,.082,.674,"#b98751","detail","wood");
    for(const x of [-.5,.5])o.chair(g,x,.746,"#737758");
    label(0,1.558,-1.119,.814,.233,"QUIET ZONE",ink,ivory);
    for(const s of [-1,1]){
      glass(s*.943,1.136,1.152,.458,2.187,.026);
      box(s*.719,1.135,1.142,.032,2.194,.046,ink);
      box(s*.791,1.064,1.192,.032,.42,.048,ink);
    }
    potted(-.982,.844,-.114,.84);
  }
  o.mug(g,.782,.844,.15);
  box(.289,.85,.106,.301,.012,.202,ivory).rotation.y=-.134;
  box(.32,.864,.149,.232,.011,.013,ink).rotation.y=-.326;
  if(level>1){
    box(-.492,.857,.105,.421,.019,.263,ink);
    box(-.492,1,-.046,.419,.292,.021,ink).rotation.x=-.154;
    label(-.492,1,-.033,.377,.245,"DEMO  /  01","#234b50","#cdedc1").rotation.x=-.154;
    box(-.49,.872,.08,.345,.008,.144,"#919796","keep","mesh");
  }
}

export function executive(o:OfficeObjects,g:Group,level:number){
  const {box,soft,glass,book,potted}=furnishing(o,g);
  box(0,.021,0,3.053,.042,2.424,"#a69a86","base","woven");
  glass(-1.52,1.114,-.136,.032,2.214,2.053);
  for(const z of [-1.138,.879])box(-1.52,1.11,z,.052,2.224,.054,ink);
  box(0,.817,-.065,2.047,.085,.8,walnut,"body","wood");
  box(0,.41,.279,1.961,.757,.067,walnut,"body","wood");
  for(const s of [-1,1]){
    box(s*.93,.412,-.079,.107,.766,.701,walnut,"body","wood");
    visitorChair(o,g,s*.58,.833,s*.18);
  }
  const seat=o.chair(g,0,-.845,"#40372f");
  seat.rotation.y=Math.PI;
  soft([0,1.202,-1.129],[.496,.19,.128],"#503f32");
  box(0,.87,-.092,.816,.014,.48,"#4b3931");
  box(0,.885,-.15,.459,.02,.274,"#555351");
  box(0,1.03,.003,.461,.295,.026,ink).rotation.x=.128;
  book(-.677,.862,.031,.346,"#485453");
  book(-.689,.918,.019,.291,ivory);
  o.cylinder(g,-.551,.944,-.251,.074,.059,.168,ink);
  for(let i=0;i<4;i++)o.cylinder(g,-.586+.022*i,1.051,-.24,.008,.008,.172,brass).rotation.z=.24-i*.133;
  box(.723,.881,.108,.271,.046,.12,brass);
  box(.723,1.12,.108,.021,.45,.027,brass);
  box(.622,1.353,.108,.478,.031,.081,brass);
  box(.62,1.332,.108,.435,.015,.057,ivory).material=o.glow("#ffe3ac");
  potted(.856,.861,-.241,.867);
  box(1.367,1.096,-.559,.407,2.188,1.363,walnut,"base","wood");
  for(let j=0;j<5;j++){
    box(1.367,.134+j*.466,.128,.376,.043,.068,walnut);
    for(let k=0;k<4;k++){
      const h=.217+.051*((k+j)%3);
      box(1.248+k*.078,.155+j*.466+h/2,.148,.068,h,.127,[ink,ivory,"#445755","#b8734a"][k]);
    }
  }
  if(level>1){
    glass(0,1.152,-1.218,3.09,2.288,.034);
    for(const x of [-1.508,0,1.51])box(x,1.146,-1.217,.04,2.29,.055,brass);
    potted(-1.239,.039,-.918,1.87);
  }
}

export function welcome(o:OfficeObjects,g:Group,area:Group,lobby:boolean,level:number,wide:boolean){
  const {box,soft,label,potted}=furnishing(o,g);
  o.contact(g,0,0,2.62,1.49);
  const stone=lobby?"#83776d":"#c9a887";
  box(0,.524,0,2.316,.839,.731,stone,"body",lobby?"stone":"wood");
  box(0,.06,0,2.186,.12,.67,ink,"base");
  box(0,1.0,0,2.442,.112,.824,lobby?stone:ivory,"detail","stone");
  if(lobby){
    box(0,.137,.368,2.304,.068,.027,ivory).material=o.glow("#ffe5ab");
    for(let i=0;i<9;i++)box(.614+i*.062,.548,.38,.033,.771,.051,walnut,"detail");
  }else box(-.32,.839,.389,1.487,.451,.063,ivory,"detail","stone");
  o.sign(g,o.companyName,lobby?"VISITOR CHECK-IN":"RECEPTION",1.241,.404,-.314,.642,.431,true,true);
  const pc=o.group(g,-.38,0,Math.PI);
  pc.scale.setScalar(.694);pc.position.y=1.056;
  o.monitor(pc,0,0,0,0);
  box(-.378,1.071,-.274,.354,.022,.144,ink,"keep","mesh");
  potted(.966,1.061,.016,1.32);
  box(.331,1.07,.071,.276,.024,.25,walnut);
  box(.331,1.088,.071,.252,.009,.223,ivory);
  box(.331,1.102,.071,.022,.018,.181,brass).rotation.y=.431;
  if(wide){
    for(const s of [-1,1]){
      const x=s*2.26;
      box(x,.011,.067,1.301,.022,2.602,"#b7a990","base","woven");
      for(const end of [-1,1])visitorChair(o,g,x,.054+end*.829,s*(end===1?.744:Math.PI-.744));
      o.cylinder(g,x,.248,.066,.067,.188,.459,brass);
      o.cylinder(g,x,.502,.066,.343,.343,.049,walnut);
      potted(x+s*.134,.527,.038,.94);
      furnishing(o,g).book(x-s*.123,.527,.086,.264,"#405557");
      o.contact(g,x,.035,1.494,2.79);
    }
  }
  if(level>1){
    soft([.62,1.235,.194],[.246,.358,.052],ink,.023);
    label(.62,1.259,.222,.213,.235,"CHECK IN","#254c48","#daf4c1");
    const dot=o.sphere(g,.62,1.126,.229,.021,ivory);
    const ready=o.glow("#7eefa7"),waiting=o.glow("#ffc868");
    o.animate(dot,()=>{dot.material=area.userData.inUse?ready:waiting;});
  }
}
