import * as THREE from "three";
import type {OfficeObjects} from "./officeObjects";

export type FinishKind="grass"|"pavers"|"oak"|"boards"|"plaster"|"concrete"|"limestone"|"terrazzo"|"carpet"|"linen"|"steel"|"brick";
const response:Record<FinishKind,[roughness:number,metalness:number,bumpScale:number]>={
  grass:[.98,0,.035], pavers:[.84,0,.017],
  oak:[.61,0,.003], boards:[.62,0,.011], plaster:[.95,0,.006],
  concrete:[.86,0,.014], limestone:[.55,0,.008], terrazzo:[.52,0,.004],
  carpet:[1,0,.009], linen:[.99,0,.002], steel:[.35,.78,.00045], brick:[.98,0,.016],
};

// Periodic value noise. Integer frequencies and wrapped neighbours keep the
// grain continuous across a tiled floor, even at grazing angles.
function field(seed:number){
  const grid=new Float32Array(256*256);
  for(let i=0;i<grid.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    grid[i]=seed/2147483648-1;
  }
  return (x:number,y:number,w:number,h:number)=>{
    const u=x*w,v=y*h,i=Math.floor(u),j=Math.floor(v);
    const a=i&(w-1),b=(i+1)&(w-1),c=(j&(h-1))*256,d=((j+1)&(h-1))*256;
    const tx=u-i,ty=v-j,s=tx*tx*(3-2*tx),t=ty*ty*(3-2*ty);
    return (grid[c+a]*(1-s)+grid[c+b]*s)*(1-t)+(grid[d+a]*(1-s)+grid[d+b]*s)*t;
  };
}
const byte=(n:number)=>Math.max(0,Math.min(255,Math.round(n)));
const tiles=new Map<FinishKind,ReturnType<typeof bake>>();
function bake(kind:FinishKind){
  const wood=kind==="oak"||kind==="boards", textile=kind==="linen";
  const w=kind==="boards"?1024:512, h=kind==="oak"||kind==="steel"||kind==="brick"?256:512;
  const color=new Uint8Array(w*h*4), response=new Uint8Array(w*h*4);
  const noise=field(147);
  let seed=9582;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h,k=(j*w+i)*4;
    const grit=random()-.5;
    let value=235,height=128,rough=209,tint=0;
    if(wood){
      const row=kind==="boards"?Math.floor(j/32):0;
      const shift=row*.3125;
      const warp=noise(x,y,4,4)*.018+noise(x,y,16,8)*.003;
      const v=y+warp+shift;
      const rings=Math.pow(.5+.5*Math.cos(2*Math.PI*(v*54+noise(x,v,4,16)*1.24)),4);
      const fibres=noise(x,v,8,256)*16+noise(x,v,32,128)*9;
      const plank=noise(Math.floor((x+shift)*2)/2,row/16,2,16);
      value=226+plank*16+fibres-rings*22+grit*12+noise(x,v,4,32)*10;
      height=142+fibres*.9-rings*21+grit*22;
      rough=193-fibres+plank*17+grit*21;
      tint=6-plank*4;
      if(kind==="boards" && (j%32===0||(i+row*320)%512===0)){
        value*=.61;height=34;rough=246;
      }
    }else if(kind==="carpet"){
      // Quarter-turned carpet tiles with a heathered pile. Low frequency
      // variations survive mipmapping, the individual tufts show up close.
      const col=i>>7,row=j>>7,turn=(row+col)%2;
      const a=turn?x:y, b=turn?y:x;
      const yarn=noise(a,b,32,256)*.6+noise(a,b,4,128)*.4;
      const backing=noise(col*.25,row*.25,4,4);
      const loop=Math.cos(2*Math.PI*(b*128+noise(a,b,16,32)*.16));
      const dye=noise(a,b,8,16)*7+noise(a,b,4,64)*9;
      const fleck=random()>.91?24:0;
      value=212+backing*12+grit*57+yarn*39+loop*10+dye+fleck;
      height=133+grit*63+loop*29+yarn*42;
      tint=backing*4+fleck*.56;
      rough=245+grit*18;
      if(j%128===0 || i%128===0){value*=.77;height=62;}
    }else if(kind==="grass"){
      const patches=noise(x,y,4,4)*19+noise(x,y,16,16)*14+noise(x,y,32,32)*8;
      const thatch=noise(x,y,64,128)*27+noise(x,y,128,256)*25;
      const blade=noise(x,y,256,128);
      value=214+patches+thatch+grit*48+blade*23;
      tint=patches*.56+blade*14;
      height=128+blade*66+thatch+grit*71;
      rough=243+grit*20;
    }else if(kind==="pavers"){
      const row=j>>6,start=i+(row%2)*64;
      const tone=noise(Math.floor(start/128)/4,row/8,4,8);
      const edge=Math.min(start%128,127-start%128,j%64,63-j%64);
      const sand=noise(x,y,128,128)*12+noise(x,y,16,16)*9+grit*36;
      value=230+tone*15+sand;
      height=152+sand;
      rough=223+grit*37;
      tint=tone*7;
      if(edge<2){height=edge?113:45;value*=edge?.96:.64;rough=248;}
    }else if(textile){
      const step=6;
      const warp=Math.sin(Math.PI*2*(i+.29*noise(x,y,8,32))/step);
      const weft=Math.sin(Math.PI*2*j/step);
      const stripe=noise(x,y,4,256)*.65+noise(x,y,256,4)*.35;
      const weave=.6*warp+.4*weft;
      value=213+grit*54+weave*23+stripe*24;
      height=134+weave*53+grit*35;rough=249;

    }else if(kind==="steel"){
      const line=noise(x,y,8,256)+noise(x,y,2,128);
      value=232+line*11+grit*9;
      height=128+line*21;rough=185+line*36+grit*22;
    }else{
      const cloud=noise(x,y,4,4)*.49+noise(x,y,8,8)*.26+noise(x,y,16,16)*.14+
        noise(x,y,32,32)*.09+noise(x,y,64,64)*.06+noise(x,y,128,128)*.04;
      const pore=noise(x,y,256,256);
      const coarse=kind==="concrete"||kind==="brick";
      value=232+cloud*(coarse?64:29)+grit*(coarse?35:16)+pore*13;
      height=131+cloud*52+pore*27+grit*32;
      rough=198+cloud*63+pore*16;
      if(kind==="brick"){
        const row=Math.floor(j/32),col=Math.floor((i+32*(row%2))/64);
        const firing=noise(col/8,row/8,8,8);
        value+=firing*28-16;tint=17+firing*14;
        if(j%32<2||(i+32*(row%2))%64<2){height=28;value=166;tint=-42;}
      }
      if(kind==="concrete"){
        if(pore<-.81){value-=68;height-=53;}
        rough+=grit*38;
      }
      if(kind==="limestone"){
        const vein=Math.abs(noise(x+cloud*.08,y+cloud*.26,4,8));
        value-=Math.max(0,1-vein*19)*26;
        if(i%128===0||j%128===0){value=166;rough=240;height=32;}
      }
      if(kind==="terrazzo" && Math.abs(noise(x,y,128,128))>.54){
        value=grit*25+156+49*pore;rough=152;tint=pore*21;
      }
    }
    color[k]=byte(value+tint*.33);color[k+1]=byte(value-tint*.32);color[k+2]=byte(value-tint);
    color[k+3]=255;
    // Three samples height in red and microsurface roughness in green.
    response[k]=byte(height);response[k+1]=byte(rough);response[k+3]=255;
  }
  return {w,h,color,response};
}

type Maps={map:THREE.DataTexture;bumpMap:THREE.DataTexture;roughnessMap:THREE.DataTexture};
const resources=new WeakMap<OfficeObjects,Map<string,Maps>>();

// Pixel data survives switching offices. GPU textures belong to just one
// scene, and are shared by all desks and floors with the same repeat.
export function surfaceMaps(o:OfficeObjects,kind:FinishKind,u=1,v=1){
  if(!resources.has(o))resources.set(o,new Map());
  const cache=resources.get(o)!;
  const key=kind+"/"+u+"/"+v;
  if(!cache.has(key)){
    if(!tiles.has(kind))tiles.set(kind,bake(kind));
    const tile=tiles.get(kind)!;
    function texture(bytes:Uint8Array,srgb:boolean){
      const t=new THREE.DataTexture(bytes,tile.w,tile.h);
      t.name=kind+(srgb?" albedo":" relief");
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
      t.magFilter=THREE.LinearFilter;
      t.minFilter=THREE.LinearMipMapLinearFilter;
      t.generateMipmaps=true;t.anisotropy=4;
      t.repeat.set(u,v);
      t.needsUpdate=true;
      return t;
    }
    const relief=texture(tile.response,false);
    cache.set(key,{map:texture(tile.color,true),roughnessMap:relief,bumpMap:relief});
  }
  const [roughness,metalness,bumpScale]=response[kind];
  return {...cache.get(key)!,roughness,metalness,bumpScale};
}

export function textured(o:OfficeObjects,kind:FinishKind,color:string,u=1,v=1){
  return new THREE.MeshStandardMaterial({color,...surfaceMaps(o,kind,u,v)});
}

// Four 60 cm tiles across each repeat, even on long narrow runners.
export function carpet(o:OfficeObjects,color:string,width:number,depth:number){
  return textured(o,"carpet",color,width/2.4,depth/2.4);
}

export function releaseSurfaces(o:OfficeObjects){
  resources.get(o)?.forEach(m=>{m.map.dispose();m.bumpMap.dispose();});
  resources.delete(o);
}
