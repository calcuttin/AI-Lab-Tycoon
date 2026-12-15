import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, ivory, chrome, walnut } from "./furnishing";

export function retreat(o:OfficeObjects,g:THREE.Group,nap:boolean,level:number,house:boolean){
  const {box,potted,book,lamp,ring}=furnishing(o,g);
  box(0,.02,0,2.56,.04,1.893,"#c39f76","base","woven");
  for(const sign of [-1,1])for(const z of [.845,.889])box(0,.042,sign*z,2.54,.005,.015,"#815e48");
  if(nap){
    for(const side of [-1,1]){
      const chair=o.group(g,.618*side,.167,-.241*side);
      const fabric=side===1?"#777651":"#555560";
      // Pull the back up around the occupant, scoop out the seat and
      // stretch the hem outwards where the filling rests on the rug.
      const shell=new THREE.SphereGeometry(1,32,20);
      const pos=shell.getAttribute("position");
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const folds=1+.032*Math.sin(Math.atan2(x,z)*16)*Math.abs(y);
        const rise=y>0 ? y*(.134+.32*x*x+.71*Math.max(0,-z)) : .284*y;
        pos.setXYZ(i,x*.575*folds,.333+rise,z*(z>0?.403:.584)*folds);
      }
      shell.computeVertexNormals();
      const bag=o.mesh(chair,shell,o.material(fabric,.96),0,0,0);
      bag.userData.part="body";
      bag.userData.unbatched=true; // The sculpted shell is no longer a sphere.
      const seam=furnishing(o,chair).ring(0,.213,0,.525,.009,"#433f35");
      seam.rotation.x=Math.PI/2;
      seam.position.z=-.081;
      seam.scale.y=.855;
      o.contact(chair,0,0,1.27,1.25);
      // Knit throw over the outside arm, leaving the seat free.
      const cloth=new THREE.PlaneGeometry(.368,.849,14,18);
      const points=cloth.getAttribute("position");
      for(let j=0;j<points.count;j++){
        const t=points.getY(j)/.849+.5, s=points.getX(j);
        const a=.72+t*1.314, pleat=.012*Math.cos(s*82);
        const z=s+.036;
        const r=Math.sqrt(1-z*z);
        const px=Math.sin(a)*r, py=Math.cos(a)*r;
        const rise=py>0 ? py*(.134+.32*px*px+.71*Math.max(0,-z)) : .284*py;
        points.setXYZ(j,side*(.589+pleat)*px,.355+rise+pleat*.5,z*(z>0?.403:.584));
      }
      cloth.computeVertexNormals();
      o.mesh(chair,cloth,new THREE.MeshStandardMaterial({color:side>0?"#b39573":"#ccb89e",side:THREE.DoubleSide,roughness:.99}),0,0,0).userData.part="detail";
    }
    o.cylinder(g,0,.323,-.592,.142,.168,.566,walnut);
    o.cylinder(g,0,.614,-.592,.271,.26,.046,walnut);
    o.mug(g,-.123,.641,-.529);
    potted(.088,.64,-.643,.765);
    lamp(-.643,-.672);
  }else{
    box(0,.247,-.746,2.38,.421,.355,"#af8254","base","wood");
    for(let i=0;i<5;i++)box(-.908+i*.453,.252,-.561,.416,.267,.021,"#523828");
    for(const [x,z,c] of [[.3,.2,"#c1a47e"],[-.653,.018,"#707455"]] as const){
      const c1=o.sphere(g,x,.127,z,.386,c);
      c1.scale.y=.269;c1.userData.part="body";
      ring(x,.128,z,.381,.009,"#987759").rotation.x=Math.PI/2;
    }
    potted(-.87,.461,-.693,1.97);
    potted(.93,.462,-.754,1.33);
    o.cylinder(g,.631,.542,-.729,.076,.074,.165,ivory);
    const flame=o.sphere(g,.631,.661,-.729,.029,ivory);
    flame.material=o.glow("#ffae3e");
    o.animate(flame,t=>{flame.scale.y=1.48+.24*Math.sin(10*t);});
    const roll=o.cylinder(g,-.561,.135,.687,.094,.094,.72,"#3e4846");
    roll.rotation.z=Math.PI/2;
    ring(-.194,.135,.687,.061,.008,ink).rotation.y=Math.PI/2;
    book(-.344,.46,-.73,.293,walnut);
  }
  if(level>1||house){
    const x=nap?.86:.027;
    box(x,1.087,-.928,.838,1.932,.048,"#aa7c4e","base","wood");
    box(x,.301,-.844,.841,.534,.258,walnut,"base","wood");
    if(nap)for(let i=0;i<6;i++){
      const height=.218+(i%3)*.066;
      box(x-.282+i*.081,.568+height/2,-.828,.076,height,.184,[ink,"#865443",ivory][i%3]);
    }
    box(x,1.511,-.858,.874,.663,.052,walnut,"detail","wood");
    box(x,1.511,-.825,.815,.615,.017,ivory);
    const print=o.texture(256,192,c=>{
      c.fillStyle="#ddb793";c.fillRect(0,0,256,192);
      c.fillStyle="#fff3ca";c.beginPath();c.arc(167,51,27,0,Math.PI*2);c.fill();
      for(let i=0;i<3;i++){
        c.fillStyle=["#807d74","#535f5d","#253f43"][i];
        for(let x=0;x<256;x++)c.fillRect(x,78+i*41+23*Math.cos(i+x*.029)+7*Math.sin(.08*x),1,192);
      }
    });
    o.mesh(g,new THREE.PlaneGeometry(.72,.519),new THREE.MeshBasicMaterial({map:print}),x,1.512,-.811);
  }
  if(level>1){
    potted(1.116,.04,nap?-.542:.338,1.18);
    if(!nap)lamp(-.18,-.281);
    else book(.094,.039,.653,.262,"#774536");
  }
}

export function gym(o:OfficeObjects,g:THREE.Group,area:THREE.Group,full:boolean,level:number,wide:boolean){
  const {box,soft,wire,ring,label}=furnishing(o,g);
  const x=full?-.47:0;
  area.userData.beltX=x;
  if(wide){
    // Separate the free weights from the machine's step-off area.
    for(const side of [-1,1]){
      box(side*2.158,.017,0,1.414,.034,2.639,"#474746","base","woven");
      o.contact(g,side*2.16,-.392,1.46,2.28);
    }
    const rack=o.group(g,-2.2,0,Math.PI/2);
    const rackKit=furnishing(o,rack);
    for(const s of [-1,1]){
      rackKit.box(s*.751,.09,0,.105,.109,1.08,ink);
      rackKit.box(s*.751,1.055,-.294,.103,1.992,.104,ink);
      for(let n=0;n<10;n++)rackKit.box(s*.751,.686+n*.132,-.239,.035,.035,.008,chrome);
      rackKit.box(s*.751,1.296,-.179,.094,.053,.156,chrome);
      for(const dx of [.891,.986,1.068])
        o.cylinder(rack,s*dx,1.374,-.154,.212,.212,.075,dx===.986?"#974736":ink).rotation.z=Math.PI/2;
    }
    rackKit.box(0,2.095,-.294,1.612,.091,.108,chrome);
    o.cylinder(rack,0,1.374,-.154,.036,.036,2.419,chrome).rotation.z=Math.PI/2;
    for(const z of [-.711,.371]){
      o.cylinder(g,2.24,.096,z,.247,.281,.117,ink);
      o.sphere(g,2.24,.522,z,.423,z<0?"#5e6e68":"#a56641");
      for(let n=-2;n<=2;n++)ring(2.24,.522+n*.076,z,Math.sqrt(.423**2-(n*.076)**2),.006,"#515252").rotation.x=Math.PI/2;
    }
    for(let i=0;i<4;i++)o.cylinder(g,1.827+i*.267,.391,1.054,.114,.114,.714,i%2?ink:"#7f8271");
  }
  box(x,.016,0,full?1.06:.987,.032,1.833,"#434445","base","woven");
  if(!full){
    // Both the rig's foot targets and the pedal cranks use this same clock.
    for(const z of [-.554,.458]){
      box(0,.077,z,.738,.082,.089,ink,"base");
      for(const s of [-1,1])box(s*.328,.062,z,.096,.085,.105,"#353535");
    }
    box(0,.154,-.056,.108,.096,1.128,ink);
    box(0,.518,.194,.084,.928,.087,chrome).rotation.x=.19;
    box(0,.521,-.296,.103,1.04,.091,ink).rotation.x=.18;
    box(0,.517,-.047,.092,.086,.604,ink).rotation.x=-.729;
    soft([0,.963,.265],[.277,.084,.323],ink,.036);
    wire([[-.284,1.26,-.424],[-.254,1.161,-.352],[0,1.118,-.30],[.254,1.161,-.352],[.284,1.26,-.424]],.03,ink);
    box(0,1.111,-.332,.063,.291,.072,chrome);
    box(0,1.247,-.348,.255,.176,.048,ink).rotation.x=-.346;
    label(0,1.247,-.316,.215,.104,"RPM",ink,"#bfe8be").rotation.x=-.346;
    const fly=o.cylinder(g,0,.391,-.427,.264,.264,.151,ink);
    fly.rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      ring(s*.078,.391,-.427,.219,.013,chrome).rotation.y=Math.PI/2;
      const crank=o.group(g,s*.103,.018);
      crank.position.y=.36;
      o.box(crank,0,.068,0,.041,.158,.031,chrome);
      const pedal=o.box(crank,s*.043,.14,0,.109,.03,.129,ink);
      pedal.name="Cycle pedal";
      o.animate(crank,t=>{
        crank.rotation.x=(area.userData.inUse ? t*5 : 0)+(s===1?Math.PI:0);
        pedal.rotation.x=-crank.rotation.x;
      });
    }
    // Compact rack behind the bike, leaving the two mounting sides open.
    for(const s of [-1,1])box(s*.356,.287,-.857,.033,.511,.202,ink);
    for(const y of [.137,.398]){
      box(0,y,-.857,.741,.033,.224,ink);
      for(const dx of [-.191,.191]){
        o.cylinder(g,dx,y+.099,-.858,.018,.018,.262,chrome).rotation.z=Math.PI/2;
        for(const s of [-1,1])o.mesh(g,new THREE.CylinderGeometry(.087,.087,.077,6),o.material(ink),dx+s*.111,y+.099,-.858).rotation.z=Math.PI/2;
      }
    }
    if(level>1){
      box(.196,.637,-.389,.145,.038,.145,ink);
      o.cylinder(g,.196,.782,-.389,.054,.054,.259,"#427379");
      o.cylinder(g,.196,.927,-.389,.039,.039,.034,chrome);
    }
    return;
  }
  box(x,.091,0,.85,.132,1.75,chrome,"base","steel");
  box(x,.166,0,.68,.016,1.68,ink,"body","woven");
  const line=box(x,.177,0,.627,.003,.023,"#696e71");
  line.name="Belt seam";
  o.animate(line,t=>{line.position.z=area.userData.inUse?(t*2.37%1.62)-.81:-.79;});
  for(const s of [-1,1]){
    box(x+s*.392,.768,-.516,.074,1.38,.095,chrome,"base").rotation.x=-.109;
    box(x+s*.392,1.071,-.242,.064,.057,.718,ink);
  }
  soft([x,1.431,-.622],[.969,.118,.323],ink);
  soft([x,1.581,-.657],[.572,.307,.066],ink,.031).rotation.x=-.217;
  label(x,1.583,-.615,.487,.216,"RUN    5K","#274249","#b9f2b7").rotation.x=-.217;
  box(x,1.506,-.503,.11,.057,.079,"#b1331d");
  for(const a of [.381,.945])box(a,.463,-.202,.055,.901,.928,ink,"base");
  for(const y of [.446,.867])for(let j=0;j<3;j++){
    const z=j*.308-.522;
    o.cylinder(g,.665,y,z,.022,.022,.552,chrome).rotation.z=Math.PI/2;
    for(const a of [.451,.886]){
      const end=o.mesh(g,new THREE.CylinderGeometry(.122,.122,.128,6),o.material(ink),a,y,z);
      end.rotation.z=Math.PI/2;
    }
  }
  if(level>1){
    for(const a of [.396,.928])box(a,.241,.582,.068,.426,.41,chrome);
    soft([.664,.467,.582],[.918,.12,.41],ink,.055,"detail","woven");
    for(let j=0;j<3;j++)o.cylinder(g,.928,.574+j*.08,.568,.041,.041,.301,ivory).rotation.x=Math.PI/2;
  }
}

export function games(o:OfficeObjects,g:THREE.Group,area:THREE.Group,level:number,wide:boolean){
  const {box,ring,soft}=furnishing(o,g);
  for(const x of [-.64,.64]){
    for(const z of [-.42,.42]){
      box(x,.436,z,.065,.795,.065,ink,"base");
      if(level>1){
        ring(x,.079,z,.059,.02,ink);
        o.cylinder(g,x,.079,z,.033,.033,.064,chrome).rotation.x=Math.PI/2;
      }
    }
    box(x,.271,0,.073,.071,.876,ink,"base");
    box(x,.021,0,.079,.042,.845,ink,"base");
  }
  box(0,.832,0,1.85,.048,1.13,"#35444c","body");
  for(const s of [-1,1]){
    box(0,.857,s*.54,1.839,.006,.017,ivory);
    box(s*.903,.857,0,.017,.006,1.086,ivory);
    box(0,.938,s*.574,.038,.225,.034,ink);
  }
  box(0,.857,0,1.844,.006,.009,ivory);
  box(0,.942,0,.012,.166,1.128,ink,"keep","mesh");
  box(0,1.024,0,.021,.011,1.14,ivory);
  if(level>1){
    box(0,.324,0,1.32,.095,.085,walnut);
    for(const s of [-1,1])box(s*.29,.574,0,.062,.734,.062,ink).rotation.z=-s*.923;
  }
  const paddles=o.group(g,0,0);
  for(const s of [-1,1]){
    const paddle=o.group(paddles,s*.643,-s*.301,-s*1.13);
    o.cylinder(paddle,0,.877,0,.097,.097,.031,s<0?"#b53721":ink);
    o.box(paddle,0,.877,-.139,.049,.029,.149,walnut);
  }
  paddles.name="Resting paddles";
  paddles.traverse(m=>{m.userData.unbatched=true;});
  o.animate(paddles,()=>{paddles.visible=!area.userData.inUse;});
  if(wide){
    // Leave room around both end lines for the active rally.
    o.sofa(g,2.428,0,"#556456").rotation.y=-Math.PI/2;
    const pitch=o.group(g,-2.268,0);
    const kit=furnishing(o,pitch);
    o.contact(pitch,0,0,1.11,1.817);
    kit.box(0,.785,0,.807,.144,1.524,walnut,"base","wood");
    kit.box(0,.86,0,.743,.012,1.452,"#38614d");
    kit.box(0,.868,0,.731,.005,.014,ivory);
    kit.ring(0,.869,0,.131,.007,ivory).rotation.x=Math.PI/2;
    for(const side of [-1,1]){
      kit.box(side*.392,.963,0,.052,.229,1.536,walnut,"base","wood");
      kit.box(0,.965,side*.742,.768,.221,.057,walnut);
      kit.box(0,.95,side*.71,.266,.124,.012,ink);
      for(const end of [-1,1])kit.box(side*.314,.369,end*.641,.095,.738,.096,ink);
    }
    for(let j=0;j<8;j++){
      const z=(j-3.5)*.177,s=j%2?1:-1;
      o.cylinder(pitch,0,.968,z,.014,.014,1.038,chrome).rotation.z=Math.PI/2;
      kit.box(s*.537,.968,z,.166,.054,.056,ink);
      for(const px of j===0||j===7?[0]:[-.207,0,.207]){
        kit.box(px,.965,z,.048,.155,.047,s>0?"#b04b34":"#36568a");
        o.sphere(pitch,px,1.046,z,.031,ivory);
      }
    }
    o.sphere(pitch,.132,.899,.026,.031,ivory);
    box(0,.434,-1.162,2.907,.859,.469,walnut,"base","wood");
    soft([0,1.498,-1.334],[1.879,1.13,.084],ink);
    box(0,.899,-1.141,.874,.06,.191,ink);
    box(0,.946,-1.264,.122,.166,.091,ink);
    for(const x of [-1.219,1.219])box(x,1.072,-1.203,.218,.407,.232,ink,"keep","mesh");
    const display=furnishing(o,g).label(0,1.485,-1.285,1.757,.912,"TABLE TENNIS","#194444","#f6c369");
    o.animate(display,()=>{display.visible=!!area.userData.inUse;});
    for(const side of [-1,1]){
      const controller=o.group(g,side*.726,-1.129,side*.236);
      const pad=furnishing(o,controller);
      pad.soft([0,.898,0],[.234,.068,.125],ivory,.029);
      for(const end of [-1,1]){
        pad.soft([end*.091,.897,.052],[.061,.064,.126],ivory,.027);
        o.cylinder(controller,end*.067,.942,-.014,.021,.021,.028,ink);
      }
    }
  }
}
