import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, chrome } from "./furnishing";

// Form the lumbar arch and shoulder taper in the same space for the net
// and its perimeter tubing. Positive Z is the back of a seated employee.
function backAt(u:number,v:number){
  const width=.247+.014*Math.sin(v*Math.PI)-.034*Math.exp(-(((v-.23)/.21)**2));
  const corner=Math.abs(u)**8;
  return new THREE.Vector3(u*width,.59+.612*v+.156*corner*(.5-v),
    .242+.096*v-.065*u*u-.067*Math.exp(-(((v-.29)/.22)**2)));
}

function chairBack(){
  const net=new THREE.PlaneGeometry(1,1,16,18);
  const {position,uv}=net.attributes;
  const colors=[];
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i)*2-1,v=uv.getY(i);
    const p=backAt(u,v);
    position.setXYZ(i,p.x,p.y,p.z);
    const border=Math.max(u**8,(2*v-1)**8);
    const shade=1-.46*border-.24*Math.exp(-(((v-.29)/.11)**2))*(1-u*u);
    colors.push(shade,shade,shade);
  }
  net.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  net.computeVertexNormals();
  return net;
}

function rim(){
  const path=[];
  for(let j=0;j<4;j++)for(let i=0;i<12;i++){
    const t=i/12;
    path.push([backAt(t*2-1,0),backAt(1,t),backAt(1-t*2,1),backAt(-1,1-t)][j]);
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path,true),64,.018,8,true);
}

function weave(){
  // Interleave the warp and weft. The rounded thread shoulders and
  // staggered crossings survive even when the holes mip down to a tone.
  const bytes=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const x=i%32,y=i>>5;
    const u=(x%16-7.5)/2.65,v=(y%16-7.5)/2.14;
    const warp=u*u<1,weft=v*v<1;
    const over=warp && (!weft || (x<16)===(y<16));
    const d=over ? u : v;
    const tone=warp || weft ? 230-76*d*d+16*Math.sin(d*6) : 98;
    bytes.set([tone,tone,tone,warp || weft?255:0],i*4);
  }
  const map=new THREE.DataTexture(bytes,32,32);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(32,43);map.anisotropy=4;
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({color:"#4f5454",map,alphaTest:.1,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexColors:true,roughness:.84,bumpMap:map,bumpScale:.0005});
}

// The axle, two rounded tire shoulders and recessed bosses share one
// turned profile. A rolling chair needs just five instances of this hub.
function caster(){
  const half=[[.008,0],[.035,.004],[.039,.009],[.039,.025],
    [.036,.029],[.02,.029],[.017,.032],[.011,.032],[0,.03]];
  const profile=half.slice(1).reverse().map(([r,h])=>[r,-h]).concat(half);
  const wheel=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),12);
  const colors=[];
  for(let i=0;i<wheel.attributes.position.count;i++){
    const section=Math.abs(i%profile.length-half.length+1);
    const shade=section>=6 && section<=7 ? .126 : section===5 ? .044 : .016;
    colors.push(shade,shade*1.05,shade*1.11);
  }
  wheel.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  return wheel.rotateZ(Math.PI/2);
}

function seatContour(x:number,z:number){
  return .023*(x/.28)**2-.016*(z/.25)**4;
}

function seatPiping(){
  const points=[];
  for(let corner=0;corner<4;corner++){
    const u=corner*Math.PI/2;
    const cx=corner===0 || corner===3 ? .217 : -.217;
    const cz=corner<2 ? .1915 : -.1915;
    for(let j=0;j<=4;j++){
      const a=u+j*Math.PI/8;
      const x=cx+.061*Math.cos(a),z=cz+.061*Math.sin(a);
      points.push(new THREE.Vector3(x,seatContour(x,z),z));
    }
    // Sample the straight sides too so the seam hugs the seat's dip.
    for(let j=1;j<6;j++){
      const x=corner%2 ? Math.sign(cx)*.278 : cx*(1-j/3);
      const z=corner%2 ? cz*(1-j/3) : Math.sign(cz)*.2525;
      points.push(new THREE.Vector3(x,seatContour(x,z),z));
    }
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,true),64,.0037,5,true);
}

export function taskChair(o:OfficeObjects,parent:THREE.Object3D,x:number,z:number,color:string){
  const g=o.group(parent,x,z);
  g.userData.part="detail";
  const {soft,wire}=furnishing(o,g);
  const hardware=o.material("#303436",.4,.27);
  const base=o.group(g,0,0);
  base.userData.part="keep";
  const tread=o.sharedMaterial("caster-tread",()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64}));
  o.cylinder(base,0,.208,0,.05,.057,.211,ink);
  o.cylinder(base,0,.349,0,.031,.031,.151,chrome);
  o.cylinder(base,0,.142,0,.078,.086,.078,ink);
  for(let i=0;i<5;i++){
    const leg=o.group(base,0,0,i*Math.PI*.4);
    const spoke=o.mesh(leg,o.geometry("chair-spoke",()=>{
      const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(0,.155,0),new THREE.Vector3(0,.139,.156),new THREE.Vector3(0,.094,.306)]),6,.027,8);
      return tube.scale(1.2,.86,1);
    }),hardware,0,.018,0);
    spoke.name="Caster spoke";
    o.cylinder(leg,0,.075,.312,.015,.013,.069,chrome).rotation.x=-.17;
    o.mesh(leg,o.geometry("caster",caster),tread,0,.039,.32);
  }
  soft([0,.427,0],[.314,.091,.31],ink,.029);
  wire([[0,.427,0],[.177,.402,.074],[.274,.389,.057]],.011,chrome);
  soft([.266,.387,.055],[.051,.029,.088],ink,.014);
  soft([0,.498,0],[.538,.097,.502],ink,.044);
  const cushion=o.mesh(g,o.geometry("chair-pad",()=>{
    const pad=new RoundedBoxGeometry(.556,.124,.505,3,.061);
    const p=pad.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      p.setY(i,p.getY(i)+seatContour(x,z));
      const n=pad.attributes.normal, ny=n.getY(i);
      n.setXYZ(i,n.getX(i)-ny*.046*x/.28**2,ny,n.getZ(i)+ny*.064*z**3/.25**4);
    }
    pad.normalizeNormals();
    return pad;
  }),o.upholstery(color,1.7,1.6),0,.535,0);
  cushion.userData.paintable=true;
  cushion.userData.unbatched=true;
  o.mesh(base,o.geometry("seat-welt",seatPiping),o.material("#353737",.79),0,.535,0);
  const net=o.mesh(g,o.geometry("chair-back",chairBack),o.sharedMaterial("chair-weave",weave),0,0,0);
  net.name="Suspended mesh";
  net.userData.part="keep";
  o.mesh(g,o.geometry("chair-rim",rim),hardware,0,0,0).userData.part="keep";
  for(const s of [-1,1]){
    wire([[s*.044,.432,.066],[s*.112,.471,.271],[s*.132,.647,.313],[s*.214,.802,.226]],.022,ink);
    wire([[s*.164,.478,0],[s*.292,.497,0],[s*.307,.64,-.015]],.023,ink);
    o.cylinder(base,s*.306,.716,-.012,.017,.017,.191,chrome);
    soft([s*.305,.797,-.025],[.077,.024,.257],ink,.011);
    soft([s*.305,.819,-.025],[.085,.042,.288],"#39393a",.02);
    o.cylinder(base,s*.215,.807,.22,.027,.027,.04,ink).rotation.z=Math.PI/2;
    o.cylinder(base,s*.236,.807,.22,.013,.013,.004,chrome).rotation.z=Math.PI/2;
  }
  // The lumbar cradle sits behind the mesh, tied into the two uprights.
  const support=o.geometry("chair-lumbar",()=>{
    const pad=new THREE.BufferGeometry().copy(new THREE.SphereGeometry(1,16,10));
    const {position:p,normal:n}=pad.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,.158*x,.058*y,.018*z-.029*x*x+.014*y*y);
      n.setXYZ(i,(x+.058*x*z/.018)/.158,(y-.028*y*z/.018)/.058,z/.018);
    }
    pad.normalizeNormals();
    return pad;
  });
  o.mesh(base,support,hardware,0,.77,.231);
  wire([[-.222,.805,.215],[0,.78,.252],[.222,.805,.215]],.022,ink);
  return g;
}

// Each cap has its own bevel. Merge the whole keyboard before instancing so
// moving a desk doesn't add sixty separate objects to the render loop.
function caps(){
  const parts:THREE.BufferGeometry[]=[];
  const rows=[[...Array(13).fill(1),2],[1.5,...Array(12).fill(1),1.5],
    [1.75,...Array(11).fill(1),2.25],[2.25,...Array(10).fill(1),2.75],
    [1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]];
  rows.forEach((row,j)=>{
    let left=-.244;
    for(const units of row){
      const w=units*.0325;
      parts.push(new RoundedBoxGeometry(w-.0038,.014,.029,1,.0035)
        .translate(left+w/2,0,(j-2)*.033));
      left+=w;
    }
  });
  return mergeGeometries(parts);
}

export function keyboard(o:OfficeObjects,g:THREE.Group,h:number){
  const {soft}=furnishing(o,g);
  soft([-.026,h+.056,.22],[.518,.022,.192],"#212427",.009);
  for(const x of [-.229,.177])soft([x,h+.042,.22],[.054,.008,.147],"#202224",.004);
  soft([-.026,h+.048,.22],[.52,.004,.19],chrome,.002).material=o.material("#747877",.39,.53);
  // Leave the key strike plane fixed at h + .080 for the hand solver.
  const {wire}=furnishing(o,g);
  wire([[-.026,h+.055,.127],[-.056,h+.048,.074],[-.172,h+.045,.002],
    [-.204,h+.044,-.096],[-.211,h+.044,-.276],[-.232,h+.042,-.351]],.0038,ink);
  o.cylinder(g,-.232,h+.041,-.351,.023,.023,.004,ink);
  const keys=o.mesh(g,o.geometry("keycaps",caps),o.material("#373b3f",.53),-.026,h+.073,.22);
  keys.name="Mechanical keycaps";
  keys.userData.part="keep";
  const legends=o.sharedMaterial("legends",()=>{
    const map=o.texture(1024,352,c=>{
      c.fillStyle="#eae7da";c.textAlign="center";c.font="bold 23px monospace";
      const rows=["~1234567890-=","QWERTYUIOP[]","ASDFGHJKL;'","ZXCVBNM,./"];
      rows.forEach((row,j)=>[...row].forEach((l,i)=>c.fillText(l,34+68.27*(i+[0,1.5,1.75,2.25][j]),43+j*70.4)));
      c.font="bold 19px monospace";
      for(const [text,x,y] of [["delete",956,43],["tab",52,113],["|",973,113],
        ["caps",60,183],["enter",947,183],["shift",77,255],["shift",930,255],
        ["ctrl",43,325],["opt",128,325],["alt",208,325],["alt",726,325],
        ["fn",811,325],["menu",896,325],["ctrl",981,325]] as const)c.fillText(text,x,y);
    });
    map.anisotropy=6;
    return new THREE.MeshStandardMaterial({map,alphaTest:.27,roughness:.68});
  });
  const top=o.mesh(g,o.geometry("keyprint",()=>new THREE.PlaneGeometry(.4875,.165)),legends,-.026,h+.0803,.22);
  top.rotation.x=-Math.PI/2;top.castShadow=false;top.userData.part="keep";
}

export function display(o:OfficeObjects,g:THREE.Group,x:number,y:number,z:number,arm=false){
  const housing=o.group(g,x,z);
  housing.position.y=y;housing.userData.part="keep";
  const {soft,box,wire}=furnishing(o,housing);
  const trim=o.material("#515658",.28,.71);
  if(!arm){
    soft([0,.01,0],[.305,.02,.188],"#34383b",.009).material=trim;
    soft([0,.02,-.014],[.14,.012,.127],ink,.006);
    soft([0,.214,-.057],[.068,.404,.04],"#434749",.012).material=trim;
    soft([0,.205,-.08],[.034,.31,.012],"#25292b",.006);
    soft([0,.417,-.051],[.092,.14,.059],ink,.018);
    wire([[.095,.385,-.04],[.047,.294,-.089],[.012,.134,-.094],[0,.009,-.178]],.005,ink);
    o.cylinder(housing,0,.002,-.178,.026,.027,.004,ink);
  }
  soft([0,.51,0],[.805,.493,.052],"#242829",.012);
  soft([0,.51,.026],[.8,.483,.014],"#111518",.006);
  soft([0,.494,-.036],[.48,.3,.049],"#2a2d31",.021);
  soft([0,.51,-.069],[.119,.118,.025],ink,.011);
  for(const s of [-1,1]){
    // One grille per side keeps cooling slots visible behind VESA plates.
    const grille=box(.145*s,.595,-.061,.109,.048,.003,ink);
    grille.material=o.sharedMaterial("panel-slots",()=>{
      const map=o.texture(240,96,c=>{
        c.fillStyle="#303336";c.fillRect(0,0,240,96);
        c.fillStyle="#0e1113";
        for(let i=0;i<16;i++)c.fillRect(i*15+4,4,7,88);
      });
      return new THREE.MeshStandardMaterial({map,roughness:.58});
    });
    for(const dy of [-.058,.058])o.cylinder(housing,s*.053,.51+dy,-.081,.005,.005,.004,chrome).rotation.x=Math.PI/2;
  }
  box(0,.276,.033,.783,.016,.006,"#27292b");
  box(0,.276,.037,.041,.003,.001,chrome);
  box(.37,.276,.037,.007,.002,.001,chrome).material=o.glow("#95bfc5");
}

// Broad, folded leaves with a raised midrib and drooping tips. Vertex colours
// vary by leaf so a whole plant needs only one foliage material.
export function foliage(small:boolean){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[];
  const palette=(small ? ["#4c6d39","#64854c","#385934","#79904b"]
    : ["#385534","#627c38","#315438","#507040"]).map(c=>new THREE.Color(c));
  const cross=[-1,-.54,-.065,0,.065,.54,1];
  const rows=small ? 6 : 9;
  for(let i=0;i<(small?13:21);i++){
    const angle=i*2.39996+.12*Math.sin(3.57*i),t=(i%7)/6;
    const sn=Math.sin(angle),cs=Math.cos(angle),twist=Math.sin(i*7.32);
    const soil=small ? .157 : .473;
    const stem=small ? .032+.023*t : .24+.585*t;
    const spread=(small ? .038 : .124)*(1.13-.47*t);
    const length=(small ? .118 : .356)*(.91+.085*Math.sin(i*24));
    const color=palette[i%4];
    // Bow the petioles outward from a cluster of roots. They finish
    // inside the leaf's central rib, including on the smallest desk plant.
    const root=positions.length/3;
    for(let j=0;j<=2;j++){
      const u=j/2, r=spread*(.36+.64*u*u);
      const width=(small ? .0026 : .0078)*(1-.42*u);
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2;
        positions.push(sn*r+width*Math.sin(a),soil+u*stem,cs*r+width*Math.cos(a));
        colors.push(.053+.054*u,.077+.082*u,.021+.012*u);
        if(j){
          const a=root+4*(j-1)+k,b=root+4*(j-1)+(k+1)%4;
          indices.push(a,b,a+4,b,b+4,a+4);
        }
      }
    }
    const start=positions.length/3;
    for(let j=0;j<=rows;j++){
      const u=j/rows,arc=Math.sin(Math.PI*u);
      // A finite width at the tip keeps both normals defined. The outer
      // leaves unfurl and sag while new growth stays almost upright.
      const half=length*(.32+.03*twist)*(.014+arc**.68)*(1.27-.6*u);
      const r=spread+length*(1.01-t*.58)*u;
      const h=soil+stem+length*((.61+.67*t)*u-(small?.435:.87)*u*u);
      for(let k=0;k<cross.length;k++){
        const v=cross[k],edge=Math.abs(v);
        const side=half*v+length*.102*twist*u*u;
        const ripple=Math.sin(17*u+angle)*.043*edge;
        const lift=.29*edge+v*twist*(.42*u-.1)+ripple+(v===0?.059:0);
        positions.push(r*sn+side*cs,h+half*lift,r*cs-side*sn);
        const light=(.71+.28*u+.11*t)*(1+.16*v*twist+.075*Math.cos(22*u+v)-.13*edge);
        const vein=v===0 ? .55-.32*u : 0;
        colors.push(color.r*light+.153*vein,color.g*light+.202*vein,color.b*light+.041*vein);
        const p=start+j*cross.length+k;
        if(j && k)indices.push(p-1-cross.length,p-1,p,p-1-cross.length,p,p-cross.length);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
