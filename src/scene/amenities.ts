import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, ivory, walnut, chrome, brass } from "./furnishing";
import { coffeeMaker } from "./coffee";

const sage="#808568", steel="#c3c5c5";
const colors=["#a33420","#d79d3e","#346358","#4c8298","#893c56"];

export function pantry(o:OfficeObjects,g:THREE.Group,area:THREE.Group,kitchen:boolean,level:number,house:boolean){
  const {box,glass,soft,wire,ring,potted,label}=furnishing(o,g);
  const builtIn=area.userData.fixture==="kitchen";
  const upper=builtIn?"#b97a4e":sage;
  const left=kitchen?-1.55:-1.22,right=kitchen?.81:1.22;
  const w=right-left, mid=(left+right)/2;
  o.contact(g,0,0,kitchen?3.23:2.61,1.36);
  box(mid,.457,0,w-.06,.876,.703,sage,"body");
  box(mid,.06,0,w-.072,.12,.709,ink,"base");
  box(mid,.925,0,w,.08,.78,"#c39468","detail","wood");
  if(house)box(mid,.479,-.688,w,.948,.612,"#ae855d","detail","wood");
  box(mid,1.41,-.366,w,.89,.044,ivory,"keep","tile");
  for(const x of [left+.024,right-.024])box(x,1.414,-.328,.044,.886,.065,ink,"base");
  function drawer(x:number,width:number){
    for(const [y,h] of [[.412,.56],[.786,.17]]){
      box(x,y,.364,width-.008,h,.033,sage,"body");
      box(x,y,.38,width-.075,h-.059,.012,"#727b60","body");
      soft([x,y+h*.23,.399],[.112,.033,.036],brass,.013);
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
    for(const h of [.433,1.28])box(.906,h,.416,.027,.472,.068,chrome);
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
    box(x,.977,0,.753,.023,.65,ink);
    for(const dx of [-.172,.172])for(const z of [-.139,.139])
      ring(x+dx,.994,z,.115,.012,chrome).rotation.x=Math.PI/2;
    o.cylinder(g,x+.17,1.074,-.132,.15,.13,.146,"#375547");
    o.cylinder(g,x+.17,1.155,-.132,.097,.158,.041,chrome);
    box(x+.17,1.19,-.132,.063,.038,.038,ink);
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
    box(.426,.973,.035,.536,.017,.442,chrome);
    box(.426,.985,.035,.457,.008,.35,"#606966");
    wire([[.429,.974,-.238],[.429,1.22,-.238],[.429,1.294,-.147],[.429,1.25,-.044]],.017,chrome);
    const water=o.cylinder(g,.429,1.115,-.044,.007,.012,.267,"#abd9df");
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
      label(-.887,1.76,-.017,.073,.057,"00",ink,"#a0d8b0");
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
    box(mid,1.838,-.184,w,.054,.399,"#bb8750","detail","wood");
    for(let i=0;i<5;i++){
      const cx=-.657+i*.229,h=.277+(i%3)*.057;
      o.cylinder(g,cx,1.112,-.184,.099,.099,.292,[walnut,"#c79b55","#ad6b3f","#743a2a","#ceac72"][i]);
      const jar=o.cylinder(g,cx,.966+h/2,-.184,.106,.106,h,ivory);
      jar.material=new THREE.MeshStandardMaterial({transparent:true,opacity:.27,depthWrite:false,color:"#b7cfce"});
      jar.castShadow=false;
      o.cylinder(g,cx,.983+h,-.184,.11,.11,.029,brass);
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
    const machine=o.group(g,.813,-.049);
    machine.scale.setScalar(.84);machine.position.y=.965*(1-.84);
    coffeeMaker(o,machine);
    for(let i=0;i<5;i++)o.mug(g,-.494+i*.224,1.867,-.145);
    potted(-.944,1.867,-.148,1.31);
    if(level>1)for(let i=0;i<9;i++)o.cylinder(g,.768,1.874+i*.024,-.151,.161,.127,.022,ivory);
  }
}

export function utilities(o:OfficeObjects,g:THREE.Group,area:THREE.Group,id:string,level:number){
  const {box,ring,wire,label,potted,glass}=furnishing(o,g);
  const storage=id==="storage_closet",it=id==="it_closet",room=id==="server_room";
  const twin=room||level>1&&!it;
  o.contact(g,0,0,1.96,1.34);
  const shelf=(x:number,w:number)=>{
    for(const sign of [-1,1])for(const side of [-1,1]){
      const px=x+sign*(w/2-.021);
      box(px,1,side*.298,.043,2,.044,ink,"base");
      if(side===1)for(let j=0;j<17;j++)box(px,.117+j*.107,.322,.014,.035,.004,"#111111");
    }
    for(let i=0;i<5;i++)box(x,.098+i*.468,0,w,.042,.627,"#ae8254","detail","wood");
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
    potted(-.531,1.995,-.088,1.41);
    for(const s of [-1,1])box(0,1,-.289,.029,2.396,.027,ink).rotation.z=s*.646;
    const caseX=.342;
    box(caseX,2.095,0,.612,.205,.388,ink);
    box(caseX,2.2,0,.349,.03,.157,chrome);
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
      box(center,y,.464,.622,.083,.063,chrome);
      for(let i=0;i<8;i++){
        const x=center-.259+.073*i;
        box(x,y,.501,.052,.042,.016,ink);
        wire([[x,y,.509],[x,y-.054,.56],[x-.048,y-.109,.57],[center-.306,y-.132-i*.008,.51]],.009,
          row===1&&it?"#e8b328":i%3?"#275b9a":"#bec8d9");
      }
    }
    if(room||level>=2){
      const cover=box(center,.851,.504,.632,1.331,.022,ink,"keep","mesh");
      const mat=cover.material as THREE.MeshStandardMaterial;
      mat.transparent=true;mat.opacity=.47;mat.depthWrite=false;
      box(center+.277,.867,.54,.032,.232,.046,chrome);
    }else{
      glass(center-.354,1.039,.637,.023,1.793,.404);
      box(center-.354,1.039,.843,.038,1.827,.032,ink);
    }
    label(center,.087,.433,.338,.077,it?"PATCH 01":center>0?"NODE 02":"NODE 01",ink,ivory);
    for(let i=0;i<3;i++)wire([[center-.301,1.592,.514],[center-.372,1.402,.471],[center-.372,.19,.347-i*.023],[center-.299,.123,.042]],.011,i===1?"#335781":ink);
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
