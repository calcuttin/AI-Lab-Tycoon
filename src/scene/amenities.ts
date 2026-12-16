import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, ivory, walnut, chrome, brass } from "./furnishing";
import { coffeeMaker } from "./coffee";

const sage="#808568", steel="#c3c5c5";
const colors=["#a33420","#d79d3e","#346358","#4c8298","#893c56"];

// A continuous cutout in the timber leaves room for a pressed-steel bowl.
// The rolled edge, sloping walls and coved base share the same perimeter.
function sinkCounter(o:OfficeObjects,g:THREE.Group,mid:number,w:number){
  const left=-w/2,right=w/2;
  const shape=o.geometry("sink-counter/"+w,()=>{
    const rim=new THREE.Shape();
    rim.moveTo(left,-.39);rim.lineTo(left,.39);rim.lineTo(right,.39);rim.lineTo(right,-.39);rim.closePath();
    const hole=new THREE.Path();
    const x=.426-mid;
    hole.moveTo(x-.248,-.236);hole.lineTo(x+.248,-.236);
    hole.lineTo(x+.248,.166);hole.lineTo(x-.248,.166);hole.closePath();
    rim.holes.push(hole);
    return new THREE.ExtrudeGeometry(rim,{depth:.072,bevelThickness:.004,bevelSize:.004,bevelSegments:3})
      .rotateX(-Math.PI/2).translate(0,-.036,0);
  });
  const top=o.mesh(g,shape,o.material(walnut),mid,.925,0);
  top.userData.part="detail";
  const bowl=o.geometry("sink-bowl",()=>{
    const points:number[]=[],indices:number[]=[];
    const bands=[[.273,.226,.964],[.271,.224,.97],[.25,.203,.973],[.239,.192,.966],
      [.235,.188,.952],[.209,.162,.846],[.204,.157,.832],[.186,.139,.82],[.001,.001,.82]];
    const count=32;
    for(const [i,[w,d,y]] of bands.entries())for(let j=0;j<count;j++){
      const angle=j*Math.PI*2/count;
      const round=(n:number)=>Math.sign(n)*Math.abs(n)**.23;
      points.push(w*round(Math.cos(angle)),y,d*round(Math.sin(angle)));
      if(i){
        const a=(i-1)*count+j,b=(i-1)*count+(j+1)%count;
        indices.push(a,a+count,b,b,a+count,b+count);
      }
    }
    const basin=new THREE.BufferGeometry();
    basin.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    basin.setIndex(indices);basin.computeVertexNormals();
    return basin;
  });
  const metal=o.material("#8f9694",.33,.63);
  const sink=o.mesh(g,bowl,metal,.426,0,.035);
  sink.name="Recessed steel sink";sink.userData.part="keep";
  for(const [r,height,color] of [[.04,.822,chrome],[.031,.824,ink],[.024,.826,chrome]] as const)
    o.cylinder(g,.429,height,-.044,r,r,.003,color).userData.part="keep";
  for(let j=0;j<8;j++){
    const angle=j*Math.PI*.25;
    o.cylinder(g,.429+.016*Math.cos(angle),.828,-.044+.016*Math.sin(angle),.004,.004,.002,ink).userData.part="keep";
  }
  return top;
}

export function pantry(o:OfficeObjects,g:THREE.Group,area:THREE.Group,kitchen:boolean,level:number,house:boolean){
  const {box,glass,soft,wire,potted,label}=furnishing(o,g);
  const builtIn=area.userData.fixture==="kitchen";
  const upper=builtIn?"#b97a4e":sage;
  const left=kitchen?-1.55:-1.22,right=kitchen?.81:1.22;
  const w=right-left, mid=(left+right)/2;
  o.contact(g,0,0,kitchen?3.23:2.61,1.36);
  box(mid,kitchen?.412:.457,0,w-.06,kitchen?.786:.876,.703,sage,"body");
  if(kitchen){
    box(-.739,.846,0,1.568,.094,.703,sage,"body");
    box(.743,.846,0,.074,.094,.703,sage,"body");
  }
  box(mid,.06,0,w-.072,.12,.709,ink,"base");
  const top=kitchen?sinkCounter(o,g,mid,w):soft([mid,.925,0],[w,.08,.78],"#c39468",.012,"detail");
  o.finishWorktop(top,"#c39468",w,.78);
  if(house)box(mid,.479,-.688,w,.948,.612,"#ae855d","detail","wood");
  box(mid,1.41,-.366,w,.89,.044,ivory,"keep","tile");
  for(const x of [left+.024,right-.024])box(x,1.414,-.328,.044,.886,.065,ink,"base");
  function drawer(x:number,width:number){
    // Inset Shaker panels below a shallow drawer with a cast half-cup pull.
    box(x,.786,.364,width-.009,.17,.032,sage,"body");
    box(x,.786,.381,width-.074,.11,.009,"#737b61","body");
    const handle=o.geometry("pantry-cup-pull",()=>
      new THREE.SphereGeometry(1,14,6,0,Math.PI,0,Math.PI/2).scale(.063,.029,.031));
    o.mesh(g,handle,o.material(brass),x,.773,.385).userData.part="keep";
    for(const s of [-1,1]){
      const cx=x+s*width/4;
      box(cx,.413,.364,width/2-.008,.56,.032,sage,"body");
      box(cx,.413,.381,width/2-.066,.497,.009,"#727b60","body");
      box(x+s*.044,.614,.396,.015,.014,.032,brass);
      o.sphere(g,x+s*.044,.614,.415,.017,brass).userData.part="keep";
    }
  }
  // The drinks fridge and the range share a standard appliance opening.
  const x=kitchen?-.353:.748;
  const color=kitchen?steel:ink;
  box(x,.501,.368,.797,.796,.06,ink);
  for(const s of [-1,1]){
    box(x+s*.389,.502,.413,.034,.796,.046,color);
    box(x,.506+s*.377,.412,.792,.04,.045,color);
  }
  if(kitchen){
    drawer(-1.146,.744);drawer(.426,.735);
    soft([1.181,.964,0],[.723,1.924,.77],builtIn?"#d6d7ce":steel,.036,"keep","steel");
    box(1.18,.759,.386,.704,.017,.009,ink);
    for(const h of [.433,1.28]){
      box(.906,h,.444,.025,.472,.028,chrome);
      for(const s of [-1,1])box(.906,h+s*.213,.408,.024,.026,.052,chrome);
    }
    for(let i=0;i<4;i++)box(1.183,.052+i*.012,.386,.606,.006,.005,"#565e5c");
    box(1.342,1.47,.389,.15,.189,.006,ivory).rotation.z=-.093;
    for(let i=0;i<4;i++)box(1.34-i*.002,1.505-i*.026,.394,.105-i*.012,.005,.003,"#536072").rotation.z=-.093;
    box(1.343,1.554,.398,.052,.021,.012,"#99553e");
    box(x,.493,.411,.654,.389,.021,"#313435");
    glass(x,.493,.426,.582,.299,.012);
    box(x,.792,.415,.781,.168,.042,steel,"keep","steel");
    for(let i=-2;i<=2;i++){
      if(i===0)label(x,.792,.44,.176,.063,"12:04",ink,"#8ae0cc");
      else o.cylinder(g,x+.14*i,.793,.452,.037,.037,.049,ink).rotation.x=Math.PI/2;
    }
    box(x,.667,.47,.705,.027,.046,chrome);
    box(x-.15,.509,.504,.228,.341,.018,ivory,"keep","woven");
    box(x-.15,.675,.477,.228,.023,.072,ivory);
    for(let j=0;j<2;j++)box(x-.15,.367+j*.021,.515,.225,.009,.005,"#32475c");
    soft([x,.977,0],[.753,.023,.65],ink,.007).material=o.material("#171a1c",.19,.24);
    const ceramic=o.sharedMaterial("induction marks",()=>{
      const map=o.texture(768,640,c=>{
        c.fillStyle="#1f2224";c.fillRect(0,0,768,640);
        c.strokeStyle="#807e74";c.lineWidth=2;
        for(const x of [209,559])for(const y of [180,451]){
          for(const r of [102,107]){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke();}
          c.strokeRect(x-10,y,20,1);c.strokeRect(x,y-10,1,20);
        }
        c.fillStyle="#949188";c.font="14px sans-serif";c.fillText("INDUCTION",38,603);
        for(let i=0;i<4;i++)c.fillRect(334+i*27,594,13,3);
      });
      return new THREE.MeshStandardMaterial({map,roughness:.18,metalness:.21});
    });
    const hob=o.mesh(g,o.geometry("induction panel",()=>new THREE.PlaneGeometry(.74,.637)),ceramic,x,.989,0);
    hob.rotation.x=-Math.PI/2;hob.castShadow=false;hob.userData.part="keep";
    o.cylinder(g,x+.17,1.068,-.132,.15,.13,.158,"#375547").material=o.material("#3b554a",.24,.32);
    o.cylinder(g,x+.17,1.155,-.132,.097,.158,.041,chrome);
    box(x+.17,1.19,-.132,.063,.038,.038,ink);
    for(const s of [-1,1])box(x+.17+s*.158,1.111,-.132,.071,.023,.079,ink);
    box(x,1.817,-.109,.821,.106,.54,steel,"detail","steel");
    box(x,2.061,-.206,.424,.387,.277,chrome,"detail","steel");
    for(const side of [-1,1]){
      box(x+side*.19,1.759,-.05,.133,.013,.063,ivory).material=o.glow("#ffe6b1");
      const cx=side<0?-1.151:.427;
      for(const dx of [-.178,.178]){
        if(side<0 && level>1)continue;
        box(cx+dx,1.917,-.204,.349,.681,.334,upper,"body");
        box(cx+dx,1.917,-.037,.281,.603,.024,"#737b60","body");
        box(cx+dx*.28,1.752,-.015,.016,.106,.024,brass);
      }
    }
    const tap=o.material("#b4b8b7",.22,.72);
    o.cylinder(g,.429,.982,-.238,.028,.037,.034,chrome).material=tap;
    wire([[.429,.974,-.238],[.429,1.203,-.238],[.429,1.272,-.211],
      [.429,1.3,-.142],[.429,1.272,-.074],[.429,1.227,-.044]],.016,chrome).material=tap;
    o.cylinder(g,.429,1.221,-.044,.02,.019,.036,chrome).material=tap;
    box(.49,1.011,-.238,.117,.019,.02,chrome);
    box(.543,1.031,-.238,.018,.058,.019,chrome);
    const soap=o.group(g,.7,-.233);
    soap.userData.part="keep";
    o.cylinder(soap,0,1.038,0,.043,.045,.146,"#99704a");
    box(.7,1.133,-.233,.022,.051,.023,ink);
    box(.682,1.161,-.233,.065,.01,.018,ink);
    const water=o.cylinder(g,.429,1.016,-.044,.007,.009,.38,"#abd9df");
    water.material=o.sharedMaterial("faucet water",()=>new THREE.MeshStandardMaterial({
      color:"#dcecf1",roughness:.09,transparent:true,opacity:.56,depthWrite:false}));
    water.castShadow=false;water.userData.part="keep";
    water.name="Faucet stream";
    water.userData.unbatched=true;
    o.animate(water,t=>{water.visible=!!area.userData.rinsing && t%6<2;});
    const machine=o.group(g,-.942,-.021);
    machine.scale.setScalar(.82);machine.position.y=.965*(1-.82);
    coffeeMaker(o,machine);
    potted(1.158,1.928,0,1.21);
    if(level>1){
      soft([-1.15,1.76,-.201],[.684,.383,.355],steel,.024,"keep","steel");
      box(-1.206,1.756,-.019,.487,.288,.026,ink);
      soft([-1.212,1.757,-.004],[.439,.24,.005],ink,.002).material=o.material("#16191c",.16,.26);
      for(const y of [1.66,1.855])box(-.993,y,.008,.02,.014,.039,chrome);
      o.cylinder(g,-.993,1.758,.027,.011,.011,.22,chrome);
      label(-.887,1.824,-.021,.093,.043,"0:00",ink,"#a0d8b0");
      for(const dx of [-.13,.13])box(-1.15+dx,2.081,-.036,.175,.026,.045,brass);
      for(let i=0;i<3;i++)box(-.88,1.697-i*.032,-.016,.068,.017,.023,ink);
      box(-1.15,2.102,-.209,.684,.308,.322,upper,"body");
    }
  }else{
    for(let j=0;j<3;j++)drawer(-.94+j*.515,.511);
    for(let row=0;row<3;row++){
      const y=.164+row*.231;
      box(x,y,.41,.725,.019,.121,chrome);
      for(let j=0;j<6;j++){
        const cx=x-.29+j*.116;
        o.cylinder(g,cx,y+.108,.414,.049,.049,.188,row===2?chrome:colors[(row+j)%5]);
        o.cylinder(g,cx,y+.206,.414,.043,.043,.01,ivory);
        box(cx,y+.119,.462,.052,.021,.004,ivory);
      }
    }
    glass(x,.504,.474,.754,.709,.012,.28);
    box(x+.349,.537,.497,.021,.316,.039,chrome);
    const shelf=soft([mid,1.838,-.184],[w,.054,.399],"#bb8750",.009,"detail");
    o.finishWorktop(shelf,"#bb8750",w,.399);
    for(const s of [-1,1]){
      box(s*.917,1.792,-.164,.042,.042,.354,ink);
      box(s*.917,1.679,-.329,.042,.261,.036,ink);
      box(s*.917,1.674,-.193,.03,.332,.029,ink).rotation.x=.83;
    }
    const jarGlass=o.sharedMaterial("pantry-glass",()=>new THREE.MeshStandardMaterial({
      transparent:true,opacity:.22,roughness:.17,depthWrite:false,color:"#b7cfce"}));
    for(let i=0;i<5;i++){
      const cx=-.657+i*.229,h=.277+(i%3)*.057;
      const fill=h*(.82+.13*Math.sin(1.5*i));
      o.cylinder(g,cx,.972+fill/2,-.184,.099,.099,fill,[walnut,"#c79b55","#ad6b3f","#743a2a","#ceac72"][i])
        .userData.part="keep";
      const jar=o.cylinder(g,cx,.966+h/2,-.184,.106,.106,h,ivory);
      jar.material=jarGlass;
      jar.userData.part="keep";
      jar.castShadow=false;
      o.cylinder(g,cx,.98+h,-.184,.11,.11,.029,brass).userData.part="keep";
      box(cx-.067,1+h/2,-.101,.005,h-.067,.003,"#ded9c5");
      label(cx,1.129,-.071,.142,.062,["NUTS","OATS","CHIPS","BEANS","TEA"][i]);
    }
    for(let j=0;j<2;j++){
      const cx=-.426+j*.469;
      box(cx,1.042,.143,.454,.151,.289,"#b78248","keep","cane");
      for(let i=0;i<4;i++){
        const px=cx-.153+i*.105,py=1.153+.028*(i%2);
        const packet=soft([px,py,.145],[.097,.21,.084],colors[(j*2+i)%5],.018);
        packet.rotation.z=.11*Math.sin(i*7);
        box(px,py,.192,.074,.047,.009,ivory);
      }
    }
    o.cylinder(g,-.925,1.047,.081,.218,.131,.164,walnut);
    for(let j=0;j<7;j++)o.sphere(g,-.924+.122*Math.cos(2.4*j),1.151+.082*(j===6?1:0),.082+.122*Math.sin(2.4*j),.078,["#a43825","#ee9532","#9db343"][j%3]);
    const machine=o.group(g,.889,-.049);
    machine.scale.setScalar(.84);machine.position.y=.965*(1-.84);
    coffeeMaker(o,machine);
    for(let i=0;i<5;i++)o.mug(g,-.494+i*.224,1.86,-.145);
    potted(-.944,1.865,-.148,1.31);
    if(level>1)for(let i=0;i<9;i++)o.cylinder(g,.768,1.874+i*.024,-.151,.161,.127,.022,ivory);
  }
}

export function utilities(o:OfficeObjects,g:THREE.Group,area:THREE.Group,id:string,level:number){
  const {box,ring,label,potted,glass}=furnishing(o,g);
  const storage=id==="storage_closet",it=id==="it_closet",room=id==="server_room";
  const twin=room||level>1&&!it;
  o.contact(g,0,0,1.96,1.34);
  const shelf=(x:number,w:number)=>{
    for(const sign of [-1,1])for(const side of [-1,1]){
      const px=x+sign*(w/2-.021);
      box(px,1,side*.298,.043,2,.044,ink,"base");
      if(side===1)for(let j=0;j<17;j++)box(px,.117+j*.107,.322,.014,.035,.004,"#111111");
    }
    for(let i=0;i<5;i++){
      const y=.098+i*.468;
      box(x,y,0,w,.042,.627,"#ae8254","detail","wood");
      box(x,y-.013,.315,w-.073,.039,.019,ink,"base");
      for(const s of [-1,1])box(x+s*(w/2-.021),y,.325,.018,.018,.009,chrome);
    }
    for(let i=0;i<4;i++){
      const y=.119+i*.468;
      for(let j=0;j<(it?1:2);j++){
        const px=x+(it?0:(j-.5)*w*.46),bw=w*(it?.805:.407);
        if(i===1 && j===0){
          for(let k=0;k<4;k++)ring(px,y+.168,.147+k*.031,.137,.018,k%2?ink:"#ce932d");
          box(px,y+.086,0,bw,.166,.511,"#b18a59","body");
          label(px,y+.093,.259,bw*.85,.115,it?"CAT 6":"IMPORTANT CABLES");
          continue;
        }
        const cardboard=(i+j)%2===0;
        const pack=o.group(g,px,.017);
        const kit=furnishing(o,pack);
        kit.box(0,y+.166,0,bw,.328,.48,cardboard?"#b98756":"#596059","body");
        if(cardboard){
          kit.box(0,y+.165,.242,.075,.327,.006,"#d3ac70");
          kit.box(0,y+.332,0,.075,.006,.488,"#d3ac70");
          kit.box(0,y+.336,0,.004,.002,.479,"#9d7651");
          for(let k=0;k<9;k++)kit.box(-bw*.283+.009*k,y+.061,.242,.003+k%3*.001,.044,.004,ink);
          kit.label(bw*.208,y+.204,.248,bw*.332,.073,["PARTS","RAM","V1","V2"][i]);
        }else{
          kit.box(0,y+.314,0,bw+.023,.041,.498,ink);
          kit.box(0,y+.228,.247,.159,.043,.022,ink);
          for(const s of [-1,1])kit.box(s*bw*.35,y+.3,.253,.045,.085,.017,chrome);
        }
        if(i===2 && j===0)o.animate(pack,t=>{pack.position.z=.017+(area.userData.inUse ? .113*(1-Math.cos(t*2)):0);});
      }
    }
  };
  if(storage){
    shelf(0,1.554);
    potted(-.531,1.991,-.088,1.41);
    for(const s of [-1,1])box(0,1,-.289,.029,2.396,.027,ink).rotation.z=s*.646;
    const caseX=.342;
    box(caseX,2.095,0,.612,.205,.388,ink);
    box(caseX,2.2,0,.349,.03,.157,chrome);
    for(let i=0;i<16;i++)box(.103+i*.031,2.13,.195,.014,.051,.006,"#12191d");
    for(let i=0;i<6;i++)box(.118+i*.044,2.05,.195,.019,.009,.006,i%4?"#9ecca7":"#cea351");
    for(let j=0;j<4;j++)box(.179+j*.099,2.303,0,.016,.203,.018,ink).rotation.z=(j-1.5)*.05;
    return;
  }
  if(it)shelf(.43,.746);
  const centers=twin?[-.414,.414]:[it?-.425:0];
  for(const center of centers){
    const rack=o.server(g,center,0,1);
    rack.userData.part="keep";
    box(center,.061,0,.792,.122,.844,ink,"base");
    box(center,2.024,0,.797,.068,.841,ink,"base");
    for(const s of [-1,1])box(center+s*.353,1.011,.429,.053,1.896,.059,ink,"base");
    for(let row=0;row<2;row++){
      const y=1.899-row*.191;
      const strip=o.group(rack,0,.464);
      strip.position.y=y;
      const ports=furnishing(o,strip);
      ports.box(0,0,0,.622,.083,.063,chrome);
      // Local cable guides are identical on every rack, so the office
      // batcher can instance the bends across bays and switch rows.
      for(let i=0;i<8;i++){
        const x=-.259+.073*i;
        const jacket=row===1&&it?"#e8b328":i%3?"#275b9a":"#bec8d9";
        ports.box(x,0,.037,.052,.042,.016,ink);
        ports.box(x,0,.056,.031,.028,.027,jacket);
        ports.box(x+.017,.017,.046,.01,.006,.004,"#b7dc8b");
        ports.wire([[x,0,.061],[x,-.054,.096],[x-.048,-.109,.106],[-.306,-.132-i*.008,.046]],.009,jacket);
      }
      ports.box(-.313,-.152,.043,.03,.108,.027,ink);
    }
    if(room||level>=2){
      const cover=box(center,.851,.504,.632,1.331,.022,ink,"keep","mesh");
      const mat=cover.material as THREE.MeshStandardMaterial;
      mat.transparent=true;mat.opacity=.47;mat.depthWrite=false;
      for(let i=0;i<2;i++){
        box(center,.182+i*1.338,.5,.659,.03,.043,ink,"base");
        box(center-.316,.32+i*1.039,.514,.044,.084,.035,chrome);
      }
      box(center+.277,.867,.54,.032,.232,.046,chrome);
    }else{
      glass(center-.354,1.039,.637,.023,1.793,.404);
      box(center-.354,1.039,.843,.038,1.827,.032,ink);
    }
    label(center,.087,.433,.338,.077,it?"PATCH 01":center>0?"NODE 02":"NODE 01",ink,ivory);
    const bundle=furnishing(o,rack);
    for(let i=0;i<3;i++)bundle.wire([[-.301,1.592,.514],[-.372,1.402,.471],
      [-.372,.19,.347-i*.023],[-.299,.123,.042]],.011,i===1?"#335781":ink);
  }
  if(room||level>1){
    for(const x of [-.316,.316])box(x,2.084,-.286,.035,.071,.142,ink,"base");
    for(const y of [2.117,2.214])box(0,y,-.286,1.628,.038,.247,ink,"base");
    for(let i=-6;i<=6;i++)box(i*.123,2.168,-.211,.021,.114,.053,chrome);
    if(level>1)for(let i=0;i<4;i++)box(0,2.157,-.169+i*.034,1.628,.031,.029,i%2?"#295b99":"#bf8923");
  }
  if(level>=3)for(const s of [-1,1]){
    glass(s*.824,1.17,0,.035,2.34,1.234);
    box(s*.824,2.34,0,.061,.062,1.262,ink,"base");
    box(s*.824,1.17,.603,.048,2.34,.037,ink,"base");
  }
}
