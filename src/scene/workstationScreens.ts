import { MeshStandardMaterial } from "three";
import type { OfficeObjects } from "./officeObjects";

// Five shared panels per office, including the small laptop. Draw once at
// native resolution. The office environment supplies reflections on the LCD.
type Context = CanvasRenderingContext2D;
const paper="#e1e5e7", muted="#8e9ca9", sea="#70c6ba", gold="#eab885", blue="#85b7e3";
function text(c:Context,s:string,x:number,y:number,color=paper,size=14,mono=false){
  c.fillStyle=color;
  c.font=mono ? size+"px monospace" : "500 "+size+"px sans-serif";
  c.fillText(s,x,y);
}
function rect(c:Context,x:number,y:number,w:number,h:number,fill:string,r=0){
  c.fillStyle=fill;
  if(!r)return c.fillRect(x,y,w,h);
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function editor(c:Context,terminal:boolean){
  const tree=["src","  components","    Chart.tsx","    Sidebar.tsx","  hooks","    useSeries.ts","  routes","    Activity.tsx","    Overview.tsx","  main.tsx","  theme.css","test","package.json","README.md"];
  const code=[
    'import { LineChart, Axis, Grid } from "./charts";',
    'import { useSeries } from "../hooks/useSeries";','',
    'export function Activity({ project, period }) {',
    '  const { events, loading } = useSeries(project);',
    '  const points = events.filter(event =>',
    '    event.timestamp >= period.start &&',
    '    event.timestamp < period.end',
    '  );','',
    '  if (loading) return <Skeleton rows={4} />;','',
    '  return (',
    '    <section aria-label="Activity">',
    '      <LineChart data={points}>',
    '        <Axis field="timestamp" />',
    '        <Grid opacity={0.2} />',
    '        <Series field="visitors" color="teal" />',
    '        <Series field="signups" color="gold" />',
    '      </LineChart>',
    '    </section>',
    '  );',
    '}'
  ];
  if(!terminal){
    rect(c,0,34,188,590,"#222731");
    text(c,"EXPLORER",24,65,muted,12);
    rect(c,0,234,188,22,"#364658");
    tree.forEach((s,i)=>text(c,s,21,95+i*22,i===7?paper:muted,13,true));
    rect(c,189,34,168,36,"#262e38");rect(c,189,34,168,2,sea);
    text(c,"TS   Activity.tsx    ×",205,57,blue,13,true);
    text(c,"TS   useSeries.ts",378,57,muted,13,true);
    rect(c,189,332,960,22,"#242e39");
    code.forEach((line,i)=>{
      const y=105+22*i;
      text(c,String(i+1).padStart(2),208,y,muted,14,true);
      let cursor=255;
      for(const token of line.split(/("[^"]*"|[\w.]+)/)){
        const color=/^(if|export|function|return|import|from|const)$/.test(token)?"#d998b8":
          token.startsWith('"')?gold:/^[A-Z]/.test(token)?sea:/^[a-z]/.test(token)?blue:paper;
        text(c,token,cursor,y,color,17,true);cursor+=c.measureText(token).width;
      }
      rect(c,1035,83+i*5,line.length*1.46,2.5,i%3?muted:sea);
    });
    rect(c,749,333,2,20,paper);
  }else{
    const log=["$ npm run dev","  Ready in 204 ms","","  Listening on localhost","  Watching for changes","","✓ Compiled in 0.23 s","","$ npm test","  PASS    charts","  PASS    routes","  PASS    components","","  34 tests passed","","$ _"];
    log.forEach((s,i)=>text(c,s,37,90+31*i,s.includes("PASS")||s.includes("✓")?sea:s[0]==="$"?gold:paper,22,true));
    rect(c,610,65,2,515,"#333d43");
    text(c,"BUILD   /   LOCAL",665,105,muted,19,true);
    for(let j=0;j<26;j++){
      const h=25+72*Math.sin(j*.54)**2+37*Math.sin(j*31)**2;
      rect(c,664+16*j,338-h,10,h,sea);
    }
    text(c,"bundle    194 kB",665,402,paper,24,true);
    text(c,"watching  12 files",665,453,muted,24,true);
  }
}
function analytics(c:Context){
  const cards=[["Weekly visitors","24,832"],["New accounts","1,348"],["Conversion","5.43%"]];
  text(c,"Overview",60,103,paper,32);
  text(c,"Last 7 days     ▾",934,99,muted,18);
  for(const [i,[label,value]] of cards.entries()){
    const x=58+i*351;
    rect(c,x,142,331,115,"#25313d",9);
    text(c,label,x+24,181,muted,17);text(c,value,x+24,228,paper,32);
    text(c,["↗ 18%","↗ 11%","↗ 6%"][i],x+234,221,sea,18);
  }
  rect(c,58,281,1033,298,"#202c36",9);
  text(c,"Traffic",88,326,paper,22);
  for(let j=0;j<5;j++)rect(c,89,359+j*42,966,1,"#394653");
  for(let j=0;j<2;j++){
    c.strokeStyle=j?gold:sea;c.lineWidth=3;c.beginPath();
    for(let i=0;i<=160;i++){
      const t=i/160;
      c.lineTo(92+t*964,501-j*8-(j?58:115)*t+18*Math.sin(t*22+Math.sin(t*14)+j)+10*Math.cos(t*53+j*9)+4*Math.sin(i*i*.36+j));
    }
    c.stroke();
    rect(c,738+j*169,311,13,13,j?gold:sea,4);
    text(c,j?"Previous":"This week",765+j*169,325,muted,17);
  }
  ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach((s,i)=>text(c,s,91+i*155,554,muted,15));
}
function studio(c:Context,board:boolean){
  rect(c,0,34,185,589,"#222932");
  ["Workspace","Overview","Projects","Activity","Assets","Archive"].forEach((s,i)=>{
    rect(c,27,81+i*41,14,14,i===2?sea:muted,3);
    text(c,s,55,94+i*41,i===2?paper:muted,16);
  });
  text(c,board?"Launch plan":"Product design",228,104,paper,29);
  const items=["First run","Search","Onboarding","Empty state","Weekly report","Alerts","Pricing","Invitations","Profile"];
  for(let i=0;i<3;i++){
    const x=230+305*i;
    if(board){
      text(c,["Next up","In progress","Review"][i],x,171,muted,18);
      for(let j=0;j<3;j++){
        const y=192+j*129;
        rect(c,x,y,276,110,"#293440",8);
        rect(c,x+16,y+17,43,7,[sea,gold,blue][(i+j)%3],3);
        text(c,items[3*i+j],x+16,y+55,paper,18);
        text(c,"#"+(231+i*8+j),x+16,y+88,muted);
        rect(c,x+230,y+68,24,24,[gold,blue,sea][j],12);
      }
    }else{
      const left=x+27;
      text(c,items[i],left,163,muted,16);
      rect(c,left,181,220,379,"#ece8df",12);
      rect(c,left+12,194,196,155,["#83bdb2","#b69384","#d2b784"][i],8);
      c.fillStyle="#364253";c.beginPath();c.arc(left+108,272,47,0,Math.PI*2);c.fill();
      text(c,"0"+(i+1),left+85,286,paper,40);
      for(let j=0;j<5;j++)rect(c,left+17,375+j*20,j===4?110:186,j?5:10,j?"#c8bfb0":"#525a5c",3);
      rect(c,left+17,493,186,43,"#304640",9);
      text(c,"Continue",left+75,521,paper,16);
    }
  }
}
export function workstationScreen(o:OfficeObjects,variant:number){
  const page=variant%5;
  return o.sharedMaterial("workspace-display/"+page,()=>{
    const map=o.texture(1152,648,c=>{
      rect(c,0,0,1152,648,"#171e27");
      rect(c,0,0,1152,34,"#303741");
      const title=["Activity.tsx","Design studio","Traffic","Projects","Terminal"][page];
      text(c,title,502,23,paper,15);
      ["#d67e77","#eab965","#77b77c"].forEach((color,i)=>rect(c,16+i*21,10,12,12,color,6));
      if(page===0||page===4)editor(c,page===4);
      else if(page===2)analytics(c);
      else studio(c,page===3);
      rect(c,0,623,1152,25,"#2a4e5a");
      c.fillStyle=paper;c.font="500 14px sans-serif";
      c.fillText("main    /    "+o.companyName,18,641,826);
      text(c,page===0?"Ln 12    UTF-8     TypeScript":"Connected    •    All changes saved",870,641,paper,14);
    });
    map.anisotropy=4;
    const glass=new MeshStandardMaterial({map,emissiveMap:map,emissive:"#ecf4ff",
      emissiveIntensity:.61,color:"#8b9399",roughness:.27,envMapIntensity:.36});
    o.animatedScreens.push(glass);
    return glass;
  });
}
