import type { Office } from "../store/gameStore";
import type { OfficeCheckpoint } from "../store/officeTravel";
import { identitySeed } from "../data/employeeIdentity";
import type { Workspace } from "../data/workspace";
import { officeDisplays, type BoardProject, type DisplayKind } from "./officeDisplays";
import { foothills } from "./landscaping";
import { leasePlans } from "../data/walkGrid";
import { founderId } from "../data/contributors";
import type { ModelPortrait } from "../data/founderLooks";
import { fifthFloor } from "../data/fifthFloor";
import { fifthFloorNeighbors, officePodium } from "./fifthFloor";
import { commercialBlock, neighborhood } from "./neighborhood";
import { officeWalls } from "./officeWalls";
import { textured } from "./surfaceMaps";
import { officeCamera } from "./officeCamera";
import { officeLighting } from "./officeLighting";
import { dressDesk, cubicle, hallways, interiorCeiling } from "./workspaces";
import { finishes } from "./finishes";
import { installEquipment } from "./installedEquipment";
import { angle, equipmentFit, furnishingBay, localPoint, type Piece, type FloorPlans } from "../data/floorPlan";
import { buildCustomFloor } from "./customFloor";
import { siteOrigin, storey, transitNetwork } from "./transit";
import { departmentTrim, computeRoom, departmentBay } from "./departmentFloor";
import { facilityLevel } from "../store/facilities";
import { departments, facilityFor, officeSites, type Assignments, type Site } from "../data/officeSites";
import { defaultDesign } from "../data/officeStyles";
import { campusTrim, officeWidths, floorMaterial } from "./architecture";
import { batchOffice, OfficeFloor, personalDesk } from "./teamLife";
import { stageTeam, type Seat, type JourneyStatus } from "./routines";
import type { Demeanor } from "./employeeActing";
import type { Moment } from "../store/teamStories";
import { officeTours } from "./officeTours";
import { buildGarage, doorAssembly, doorX, garageWidth, garageFloor, deskLamp } from "./garage";
import { buildOfficeDetails, stageVacantArea } from "./officeEvolution";
import { officeStyles, accents, type OfficeDesign } from "../data/officeStyles";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getFurnishingAreas } from "../data/officeRelocation";
import { OfficeObjects } from "./officeObjects";
import {
  getUpgradeById,
  type OfficeSizeId,
  type InstalledUpgrade,
} from "../data/officeLayouts";

export interface OfficeSceneData {
  resume?:OfficeCheckpoint;
  onResume?:(id:string|null)=>void;
  companyName?: string;
  // Preview routines use the same paused, visibility-aware time as the actors.
  onOfficeSecond?: (second:number) => void;
  size: OfficeSizeId;
  design?: OfficeDesign;
  floorPlans?: FloorPlans;
  finishes?: Record<number, Partial<OfficeDesign>>;
  assignments?: Assignments;
  organization?: Office["organization"];
  site?: Site;
  upgrades: InstalledUpgrade[];
  employees: { id: string; role?: keyof Assignments; name?: string; portrait?: ModelPortrait; portraitId?:string; workspace?:Workspace; away?: boolean; working: boolean }[];
  night: boolean;
  launches: number;
  wins: number;
  rounds: number;
  stake: number;
}
export type { JourneyStatus } from "./routines";
export interface OfficeSceneController {
  checkpoint:()=>OfficeCheckpoint|undefined;
  projects:(items:BoardProject[])=>void;
  display:(kind:DisplayKind)=>void;
  viewSite: (site: number) => void;
  visit: (id:string,site:number) => void;
  setSimulation: (paused: boolean, speed: number) => void;
  select: (slotId: string | null) => void;
  zoom: (direction: number) => void;
  setWalls: (opaque:boolean) => void;
  setDoorOpen: (open: boolean) => void;
  focus: (index: number) => void;
  follow: (id: string | null) => void;
  routine: (moments: Moment[]) => void;
  expressions: (entries: [string, Demeanor][]) => void;
  showUpgrade: (slotId: string, hold?: boolean) => void;
  reveal: () => void;
  neighborhood: () => void;
  reset: () => void;
  dispose: () => void;
}
export function buildOffice(host:HTMLDivElement,data:OfficeSceneData,initiallyOpen:boolean,interactive:boolean,editSite?:number) {
  const editing=editSite!==undefined;
  const custom=data.floorPlans;
  const floorPlans=editing && custom ? custom : leasePlans({
    size:data.size, installedUpgrades:data.upgrades, assignments:data.assignments, organization:data.organization, floorPlans:custom,
  },data.employees,custom);
  data={...data,floorPlans};
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = data.night ? 1.13 : .94;
  renderer.domElement.setAttribute(
    "aria-label",
    (data.size === "hacker_den" ? "Startup garage with a rolling door, workbench and borrowed desks." : data.size==="half" ? "Floor five with your west wing, a shared lift lobby and the neighboring east wing." : "Interactive 3D office.") +
    " Drag to orbit, scroll to zoom. " + (interactive ? "Select a teammate to check in or an area to furnish." : ""),
  );
  renderer.domElement.setAttribute("role", "img");
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const garage = data.size === "hacker_den";
  const residential=garage||data.size==="house";
  const sky = residential ? (data.night ? "#111e35" : "#b1cbd3") : officeSites(data.size).length ? data.night ? "#172139" : "#a1c8df" : (data.night ? "#26323a" : "#c6cdc0");
  scene.background = new THREE.Color(sky);
  // At a narrow aspect ratio the camera can see past the edge of the lawn.
  if (residential) scene.fog = new THREE.Fog(sky, 43, 80);
  const assets = new OfficeObjects(data.companyName);
  const palette=finishes(assets);
  const models = new Map<string,{node:THREE.Group;paint:ReturnType<typeof palette.piece>}>();
  function register(p:Piece,node:THREE.Group) {
    node.userData.pieceId=p.id;
    if(!editing&&!p.paint)return;
    const paint=palette.piece(node,p);
    paint(p.paint);
    if(editing)models.set(p.id,{node,paint});
  }
  const room = new THREE.Group();
  scene.add(room);
  const width = officeWidths[data.size];
  const sites = officeSites(data.size);
  if (!residential && !sites.length) scene.fog = new THREE.Fog(sky, width * 2.64, width * 4.45);
  const depth = width * 0.72;
  if (sites.length) scene.fog = new THREE.Fog(sky, 135, 205);
  const theme = officeStyles[data.size];
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 210);
  const shared=data.size==="half"&&!editing;
  if(shared)scene.fog=new THREE.Fog(sky,65,102);
  const targetX = shared?fifthFloor.center:data.size === "small" ? 1.07 : 0;
  const targetHeight = { hacker_den: 0.94, house: .86, small: 0.95, half: -.4, medium: 1.1, large: 1, building: 1, campus: 1 }[data.size];
  const overview = (garage ? new THREE.Vector3(.81,.87,1.43)
    : data.size==="medium" ? new THREE.Vector3(.40,1.30,1.05)
    : new THREE.Vector3(.73,.85,1.42)).multiplyScalar(width);
  const defaultPosition = overview.clone();
  if(shared)defaultPosition.set(targetX+3,width*1.74,width*2.35);
  camera.position.copy(defaultPosition);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(targetX, targetHeight, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = garage ? width * 0.65 : 5;
  controls.maxDistance = sites.length ? 165 : shared ? 98 : residential ? 55 : width * 2.65;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI * (sites.length ? .499 : 0.43);
  controls.minAzimuthAngle = -0.2;
  controls.maxAzimuthAngle = Math.PI * 0.55;
  controls.enablePan = false;
  controls.update();
  const lighting=officeLighting(renderer,scene,assets,data.size,width,data.night);
  const ground=assets.box(
    scene,
    0,
    data.size === "large" ? -8.3 : data.size === "half" ? fifthFloor.street-.29 : -0.47,
    0,
    400,
    0.1,
    400,
    data.night ? (garage ? "#32445a" : "#182531") : theme.ground,
  );
  ground.material=textured(assets,"grass",data.night?"#385354":garage?"#688253":"#849957",74,74);
  ground.receiveShadow=true;
  ground.castShadow=false;
  if(sites.length)foothills(assets,scene,ground.position.y+.05,data.night);
  if(data.size==="half")officePodium(assets,scene,data.night);
  const bayX=garage?doorX:-width/2+2.75;
  if(residential)neighborhood(assets,scene,depth,bayX,data.night);
  else commercialBlock(assets,scene,data.size,depth,ground.position.y+.05,data.night);
  const bay = garage ? buildGarage(assets, room, data) : data.size === "house"
    ? doorAssembly(assets, assets.group(room, bayX - doorX, -depth / 2 + garageWidth * .36), data.night)
    : null;
  bay?.setLift(initiallyOpen ? 1 : 0);
  const floors = sites.filter(s=>!editing || s.id===editSite).map(site => {
    const root = new OfficeFloor();
    scene.add(root);
    const level = assets.group(root,0,0);
    if(!editing)level.position.copy(siteOrigin(site,data.size==="campus",width));
    return {root,room:level,site};
  });
  const walls:ReturnType<typeof officeWalls>[]=[];
  let paintShell:ReturnType<typeof palette.shell> | undefined;
  function buildLevel(room:THREE.Group, data:OfficeSceneData) {
    const facility = data.site && facilityFor(data.size,data.site.id);
    const trim = accents[data.design?.accent ?? "Original"] || (facility ? departmentTrim[facility.area] : theme.trim);
    assets.box(room, 0, -0.23, 0, width + 0.3, 0.46, depth + 0.3, "#52635c");
    const surface=floorMaterial(assets,data.size,data.design?.floor);
    if(garage && (!data.design||data.design.floor==="Original")){
      const aggregate=surface.map as THREE.DataTexture;
      surface.map=assets.texture(1024,768,c=>garageFloor(c,aggregate));
      surface.bumpMap!.repeat.set(2,1.5);
      surface.color.set("#ffffff");
      assets.garageFinish(surface,width,depth);
    }
    surface.map!.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const floor = assets.mesh(
      room,
      new THREE.PlaneGeometry(width, depth),
      surface,
      0,
      0.035,
      0,
    );
    floor.rotation.x = -Math.PI / 2;
    buildOfficeDetails(assets, room, width, depth, data);
    hallways(assets,room,data.size,trim);
    walls.push(officeWalls(assets,room,data,width,depth,editing));
    if (data.design?.greenery) {
      for (const side of [-1, 1]) {
        const edge = assets.group(room, side * (width / 2 - .58), depth / 2 - .48);
        assets.box(edge, 0, .2, 0, 1.15, .39, .67, trim);
        for (const pos of [-.29, .29]) {
          const pot = assets.group(edge, pos, 0);
          pot.position.y = .3;
          assets.plant(pot, 0, 0, pos < 0 ? .81 : 1.03);
        }
      }
    }
    if (data.design && data.design.accent !== "Original") {
      assets.box(room, 0, -.18, depth / 2 + .19, width + .3, .38, .07, trim);
      assets.box(room, width / 2 + .19, -.18, 0, .07, .38, depth + .3, trim);
      if(!data.site)assets.box(room, 0, .097, depth / 2 - .45, width - .36, .018, .64, trim);
    }
    if (data.site) {
      if (!data.design || data.design.accent==="Original") assets.box(room,0,-.19,depth/2+.18,width+.3,.35,.07,trim);
      assets.sign(room,data.site.code,facility?.title.toUpperCase() ?? "",2.2,.95, -width/2+1.65, .65,depth/2+.24,true);
    }
    if(editing || data.design?.surfaces) {
      paintShell=palette.shell(room,floor,trim,theme.trim);
      paintShell(data.design?.surfaces);
    }
  }
  if (!floors.length) buildLevel(room,data);
  for(const floor of floors) buildLevel(floor.room,{ ...data, site:floor.site,
    design:{...defaultDesign,...data.design,...data.finishes?.[floor.site.id]} });
  const clickable: THREE.Object3D[] = [];
  const markers = new Map<string, THREE.Mesh>();
  const areas = getFurnishingAreas(data.size, data.upgrades);
  // The studio receives one floor. Use the occupants assigned by the full
  // lease so private offices on other floors never get allocated a second time.
  const employeesById = new Map(data.employees.map(employee=>[employee.id,employee]));
  const seats = new Map<string, Seat>();
  const stations = new Map<string, THREE.Group>();
  const privateDesks=new Map<string,ReturnType<OfficeObjects["desk"]>>();
  const gates=Object.entries(floorPlans).map(([key,items])=>{
    const level=floors.find(f=>f.site.id===Number(key))?.room??room;
    const animate=buildCustomFloor(assets,level,data.size,items,stations,privateDesks,editing);
    if(editing) return animate;
    for(const child of level.children) {
      const piece=child.userData.pieceId && items.find(p=>p.id===child.userData.pieceId);
      if(piece && !piece.suite && child instanceof THREE.Group) {
        register(piece,child);
        if(piece.starterFor) {
          child.userData.slotId=piece.starterFor;
          clickable.push(child);
        }
      }
    }
    return animate;
  });
  for (const slot of areas) {
    if(editing && (slot.site??0)!==editSite)continue;
    const {x,z,spanX,spanZ,turn} = furnishingBay(data.size,slot);
    const installed = data.upgrades.find((u) => u.slotId === slot.id);
    const upgrade = installed && getUpgradeById(installed.upgradeId);
    const floor = floors.find(f=>f.site.id === slot.site) ?? floors[0];
    const parent = floor?.room ?? room;
    const design = {...data.design,...(slot.site ? data.finishes?.[slot.site] : undefined)};
    const facility = slot.site ? facilityFor(data.size,slot.site) : undefined;
    const original = facility ? departmentTrim[facility.area] : data.size==="campus" ? campusTrim[floor?.site.wing ?? 0] : theme.trim;
    const trim = design.surfaces?.trim?.color || accents[design.accent ?? "Original"] || original;
    const plan=floorPlans[slot.site??0];
    const piece=plan?.find(p=>p.id===slot.id);
    const starter=plan?.find(p=>p.starterFor===slot.id);
    if(slot.type!=="workstation" && !piece && (editing || !starter && custom?.[slot.site??0])) continue;
    const zone = assets.group(parent, piece?.x??starter?.x??x, piece?.z??starter?.z??z);
    zone.userData.slotId = slot.id;
    clickable.push(zone);
    // Keep the entire bay clickable, including empty floor. The highlight
    // only appears on interaction and never casts a rectangular shadow.
    const marker = assets.mesh(zone, new THREE.PlaneGeometry(
      piece ? (piece.turn%2 ? piece.d : piece.w) : spanX,
      piece ? (piece.turn%2 ? piece.w : piece.d) : spanZ,
    ), new THREE.MeshBasicMaterial({color:"#fff2af",transparent:true,opacity:0,depthWrite:false}),0,.054,0);
    marker.rotation.x = -Math.PI/2;
    marker.castShadow = marker.receiveShadow = false;
    marker.material.visible = false;
    markers.set(slot.id, marker);
    if(plan && slot.type==="workstation") marker.visible=false;
    if (slot.type === "workstation") {
      zone.userData.workstations=true;
      const assigned=plan.filter(p=>p.kind==="desk" && p.id.startsWith(slot.id+"/"));
      if (slot.site && !editing) {
        const labels = Object.entries(data.assignments ?? {}).filter(([,id])=>id===slot.id)
          .map(([role])=>departments[role as keyof Assignments]);
        const title = labels.length ? labels.join(" / ") : slot.name;
        const count=assigned.filter(p=>p.occupantId && employeesById.has(p.occupantId)).length;
        const badge = assets.sign(zone,title.toUpperCase(), count + " DESKS ASSIGNED", 2.28,.64,0,.057,spanZ/2+.37,true);
        badge.rotation.x = -Math.PI/2;
      }
      for (const seat of assigned) {
        const i=Number(seat.id.slice(slot.id.length+1));
        const scale=seat.scale??1;
        const center=localPoint(seat,0,-.35*scale);
        const desk=assets.desk(zone,center.x-x,center.z-z,i,
          upgrade?.id==="dev_workstations"||upgrade?.id==="standing_desks",upgrade?.id==="standing_desks");
        desk.group.scale.setScalar(scale);
        desk.group.rotation.y=angle(seat);
        if(seat.cubicle && upgrade?.id!=="pod_workstations") cubicle(assets,desk.group,trim);
        const shadow = assets.group(desk.group,0,0);
        shadow.position.y = .041/scale;
        assets.contact(shadow,0,.21,2.21,1.87);
        dressDesk(assets,desk.group,upgrade?.id??"basic_desks",i,installed?.level??1,garage||data.size==="house");
        if ((garage || data.size==="house") && (!upgrade || upgrade.id==="basic_desks")) {
          if (i === 0 && (!installed || installed.level===1)) deskLamp(assets, desk.group, data.night);
        }
        const employee = seat.occupantId ? employeesById.get(seat.occupantId) : undefined;
        const officeDesk=employee && privateDesks.get(employee.id);
        const home=officeDesk??desk;
        if(employee)personalDesk(assets,home.group,employee,home.standing,!!officeDesk || upgrade?.id==="dev_workstations" || desk.standing,!!officeDesk);
        if(seat)register(seat,desk.group);
        if (employee && !employee.away) seats.set(employee.id, { portrait: employee.portrait, desk: home.group, chair: home.chair, standing: home.standing, working: employee.working });
      }
    } else if (upgrade) {
      const fit = equipmentFit(upgrade.id,spanX,spanZ,turn,piece);
      const equipment = assets.group(zone,0,0,piece ? angle(piece) : -fit.turn*Math.PI/2);
      equipment.scale.setScalar(piece?.scale ?? fit.scale);
      stations.set(slot.id,equipment);
      equipment.userData.enclosed=piece?.suite;
      const dataHall=facility?.area==="compute" && piece &&
        computeRoom(assets,equipment,piece,facilityLevel(data.size,facility.site,data.upgrades),parent.userData.solids);
      if(!dataHall)installEquipment(assets,equipment,data.size,upgrade.id,installed.level,trim,data.night,fit.w);
      if(piece?.suite){
        const shell=stations.get("shell/"+piece.id)!;
        zone.attach(shell);
      }
      if(piece)register(piece,zone);
    } else if (!garage && !starter) {
      if(!facility || !departmentBay(assets,zone,data.size,slot,facility,plan,parent.userData.solids))
        stageVacantArea(assets,zone,slot,data.size);
    }
  }
  const view=officeCamera(renderer,scene,camera);
  return {renderer,view,scene,walls,camera,controls,assets,room,floors,sites,garage,width,depth,lighting,markers,stations,seats,gates,clickable,bay,defaultPosition,overview,targetX,targetHeight,palette,models,paintShell};
}

export function createOfficeScene(
  host: HTMLDivElement,
  data: OfficeSceneData,
  onSelect: ((slotId: string) => void) | undefined,
  onToggleDoor: () => void,
  initiallyOpen: boolean,
  onTalk?: (id: string) => void,
  onTravel?: (ids: string[]) => void,
  onJourneys?: (entries:JourneyStatus[]) => void,
): OfficeSceneController {
  const {renderer,view,scene,walls,camera,controls,assets,room,floors,sites,garage,width,depth,lighting,markers,stations,seats,gates,clickable,bay,defaultPosition,overview,targetX,targetHeight,palette}=buildOffice(host,data,initiallyOpen,!!onTalk);
  let doorTarget = initiallyOpen ? 1 : 0;
  let doorLift = doorTarget;
  if (bay) {
    bay.door.userData.slotId = "garage-door";
    clickable.push(bay.door);
  }
  if (!onSelect && onTalk) {
    // Fixed layouts still allow employee check-ins. Skip the furniture raycasts.
    clickable.length = 0;
    renderer.domElement.setAttribute("aria-label","Interactive 3D office. Drag to orbit, scroll to zoom. Select a teammate to check in.");
  }
  const transit = floors.length ? transitNetwork(assets, room, floors, width,depth) : undefined;
  let enclosed=false;
  const neighbors=data.size==="half"?fifthFloorNeighbors(assets,scene,data.night):undefined;
  const team = stageTeam(assets, room, width, depth, seats, stations, transit);
  const layout=identitySeed(JSON.stringify([data.size,data.assignments,data.organization?.members,data.floorPlans,data.upgrades,
    data.employees.map(e=>[e.id,e.role,!!e.away]),[...seats.keys()]]));
  const people=Array.from(team.actors.values(),actor=>actor.group);
  if (onTalk) for (const { group } of team.actors.values()) clickable.push(group);
  const tag = document.createElement("span");
  tag.className = "office-name";
  tag.hidden = true;
  host.appendChild(tag);
  let hovered: string | undefined;
  function positionTag() {
    const id = hovered ?? following;
    const actor = id && team.actors.get(id);
    tag.hidden = !actor || !actor.group.visible;
    if (!actor) return;
    const point = actor.head.getWorldPosition(new THREE.Vector3());
    point.y += .32*actor.group.scale.y;
    point.project(camera);
    tag.textContent = data.employees.find(e => e.id === id)?.name ?? "";
    tag.style.left = (point.x + 1) * 50 + "%";
    tag.style.top = (1 - point.y) * 50 + "%";
  }
  let traveling: string | undefined;
  let journeyKey = "";
  let trackedTrip:JourneyStatus|undefined;
  const displays=officeDisplays(assets,data,floors.length?floors.map(f=>f.room):[room],width);
  const batches = floors.map(f => batchOffice(f.root));
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  // Include the projecting lift lobby and a storey of shadow overhang.
  // Actors and cars live outside these groups and keep travelling off camera.
  const floorBounds = floors.map(({room}) => new THREE.Box3(
    new THREE.Vector3(-width/2-storey, -1, -depth/2-storey).add(room.position),
    new THREE.Vector3(width/2+storey, storey, depth/2+storey).add(room.position),
  ));
  let wallsBatched=false;
  // Garage door panels and cutaway walls have independent visibility.
  // Instance only the workstation bays there, including moving chairs.
  const deskBays=garage?clickable.filter(zone=>zone.userData.workstations):undefined;
  const syncBatches=transit?undefined:batchOffice(room,deskBays);
  const ceiling = garage ? undefined : interiorCeiling(assets,data.size,data.night);
  if(ceiling)scene.add(ceiling);
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enable(1);
  const pointer = new THREE.Vector2();
  let down = { x: 0, y: 0 };
  const pick = (event: PointerEvent) => {
    if (!onSelect && !onTalk) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      (-(event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects((enclosed ? [...clickable,...walls.map(w=>w.shell)] : clickable).filter(node => {
      for (let part:THREE.Object3D|null=node; part; part=part.parent) if (!part.visible) return false;
      return true;
    }), true);
    for (const hit of hits) {
      if(hit.object.userData.exterior)return;
      let object: THREE.Object3D | null = hit.object;
      while (object && object.visible) {
        if (object.userData.employeeId || (onSelect && object.userData.slotId)) return object.userData;
        object = object.parent;
      }
    }
  };
  const pointerDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const pointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
      const hit = pick(e);
      if (hit?.employeeId) onTalk?.(hit.employeeId);
      else if (hit?.slotId === "garage-door") onToggleDoor();
      else if (hit?.slotId) onSelect?.(hit.slotId);
    }
  };
  let selectedBay: string | null = null;
  let hoveredBay: string | undefined;
  function highlight(id?:string) {
    hoveredBay=id;
    markers.forEach((mesh,slotId)=>{
      const material=mesh.material as THREE.MeshBasicMaterial;
      material.opacity = selectedBay===slotId ? .14 : id===slotId ? .08 : 0;
      material.visible = material.opacity>0;
    });
    needsRender=true;
  }
  // Coalesce high-frequency trackpad events. Clicks still use the exact
  // release position immediately, including when the game is paused.
  let hoverEvent: PointerEvent | undefined;
  const pointerMove = (e: PointerEvent) => { hoverEvent = e.buttons ? undefined : e; };
  const updateHover = (e: PointerEvent) => {
    const hit = pick(e);
    hovered = hit?.employeeId;
    if(hoveredBay!==hit?.slotId) highlight(hit?.slotId);
    positionTag();
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };
  const leave = () => { hoverEvent = undefined; hovered = undefined; highlight(); positionTag(); };
  renderer.domElement.addEventListener("pointerleave", leave);
  renderer.domElement.addEventListener("pointerdown", pointerDown);
  renderer.domElement.addEventListener("pointerup", pointerUp);
  renderer.domElement.addEventListener("pointermove", pointerMove);
  let needsRender = true;
  controls.addEventListener("change", () => {
    needsRender = true;
  });
  const resize = () => {
    needsRender = true;
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov =
      (2 *
        Math.atan(
          Math.tan(THREE.MathUtils.degToRad({ hacker_den: 16.6, house: 16.7, small: 16.2, half: 17.8, medium: 16.1, large: 19, building: 19, campus: 18.5 }[data.size])) *
          Math.max(1, 1.38 / camera.aspect),
        ) *
        180) /
      Math.PI;
    camera.updateProjectionMatrix();
  };
  assets.onTextureReady=()=>{needsRender=true;};
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = true,
    speed = 1,
    time = 0,
    last = 0,
    visible = true;
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    needsRender = true;
  });
  intersection.observe(host);
  let flight: ((now: number) => void) | undefined;
  let following: string | null = null;
  let initialized = false;
  let lastSecond = 0;
  let deskTime = 0;
  // The opening garage is paused until the first Play. Let the solo founder
  // type and look around without advancing the calendar or moving anyone.
  const opening = garage && !data.launches && data.employees.length===1 && data.employees[0].id===founderId;
  controls.addEventListener("start", () => { flight = undefined; autoAngle = false; });
  function orbitLimits(unrestricted: boolean) {
    controls.minAzimuthAngle = unrestricted ? -Infinity : -.2;
    controls.maxAzimuthAngle = unrestricted ? Infinity : Math.PI*.55;
  }
  function fly(position = defaultPosition, target = new THREE.Vector3(targetX, targetHeight, 0), hold=false, hallway=false) {
    controls.maxPolarAngle = Math.PI * (sites.length || hallway ? .499 : .43);
    // Moving to a face or a room entrance can cross the cutaway camera limits.
    orbitLimits(true);
    const from = camera.position.clone();
    const look = controls.target.clone();
    let start: number | undefined;
    flight = now => {
      start ??= now;
      const progress = reducedMotion.matches ? 1 : THREE.MathUtils.smoothstep(now - start, 0, 880);
      camera.position.lerpVectors(from, position, progress);
      controls.target.lerpVectors(look, target, progress);
      needsRender = true;
      if (progress === 1) {
        flight = undefined;
        orbitLimits(hold || enclosed || !!following || position.x < target.x);
      }
    };
  }
  let selectedSite = sites[0]?.id;
  let autoAngle = true;
  let tourLevel: number | undefined;
  const active = () => floors.find(f=>f.site.id===selectedSite);
  function frame() {
    if (!transit) return fly();
    const origin = active()?.room.position;
    if (origin) return fly(defaultPosition.clone().add(origin),origin.clone().add(new THREE.Vector3(0,1,1)));
    const height = Math.max(...sites.map(s=>s.level))*storey + 4;
    const campus = data.size==="campus";
    const center = new THREE.Vector3(0,height/2,campus ? 4 : 0);
    const halfView=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect;
    const distance=Math.max(72,(1.5*width+7)/halfView+depth*.65);
    const offset = campus ? new THREE.Vector3(6,28,distance) : new THREE.Vector3(10,7,Math.max(38,height*1.73));
    fly(center.clone().add(offset),center);
  }
  // When an enclosed office is viewed at desk height, move the eye inside
  // its perimeter and recover the remaining framing distance vertically.
  function inside(eye:THREE.Vector3,target:THREE.Vector3,origin:THREE.Vector3){
    const reach=eye.distanceTo(target);
    if(Math.abs(target.x-origin.x)>=width/2 || Math.abs(target.z-origin.z)>=depth/2)return eye;
    eye.x=THREE.MathUtils.clamp(eye.x,origin.x-width/2+.38,origin.x+width/2-.38);
    eye.z=THREE.MathUtils.clamp(eye.z,origin.z-depth/2+.38,origin.z+depth/2-.38);
    eye.y=target.y+Math.sqrt(Math.max(0,reach**2-(eye.x-target.x)**2-(eye.z-target.z)**2));
    return eye;
  }
  function followTarget(actor:NonNullable<ReturnType<typeof team.actors.get>>) {
    const {group,head}=actor;
    const target=group.position.clone();
    // Track the upper chest as the player zooms in. Do not let a seated
    // employee's screen or a standing employee's waist become the focal point.
    const near=autoAngle ? 0 : 1-THREE.MathUtils.smoothstep(controls.getDistance()/group.scale.y,.85,2.1);
    target.y+=1.12*group.scale.y;
    if(near){
      const face=head.getWorldPosition(new THREE.Vector3());
      face.y+=.032*group.scale.y;
      target.lerp(face,near);
    }
    return target;
  }
  function followOffset(group:THREE.Group) {
    const scale = group.scale.y;
    const id=group.userData.employeeId;
    const visit=team.visits.get(id);
    if(trackedTrip && trackedTrip.id===id){
      const {phase,riders}=trackedTrip;
      const z=group.position.z-depth/2;
      if(phase==="Riding shuttle" || phase==="Boarding shuttle" || phase==="Leaving shuttle"){
        // Close in as we pass the roadside trees so trunks never cross the passenger.
        const distance=Math.abs(group.position.x-Math.round(group.position.x/(width+6))*(width+6));
        const curb=THREE.MathUtils.smoothstep(distance,2.37,4.3);
        return new THREE.Vector3(.32,.18,-5.38+3.13*curb);
      }
      if(phase==="Waiting for shuttle" || phase==="Crossing plaza" && trackedTrip.shuttle && z>6.1)
        return new THREE.Vector3(-1.43,1.68,-3.53);
      if(phase==="Bench break" || phase==="Lunch outside")return new THREE.Vector3(1.29,1.35,-3.69);
      if(phase==="Walking together")return new THREE.Vector3(3.6,2.38,2.4);
      if(phase==="Crossing plaza" && z>6.1)return new THREE.Vector3(-3.35,4.86,1.73);
      if(phase==="In meeting")return new THREE.Vector3(1.58,4.84,3.48);
      if(phase==="Crossing plaza"){
        // Stay between the walkers and the nearest edge of the tree canopy.
        const offset=new THREE.Vector3(.12,1.04,4.82);
        offset.lerp(new THREE.Vector3(4.36,2.14,2.59),THREE.MathUtils.smoothstep(z,1.84,4.4));
        offset.z=Math.min(offset.z,8.58-z);
        return offset;
      }
      if(phase==="Boarding" || phase==="Riding lift" || phase==="Exiting lift")
        return new THREE.Vector3(.09,.46,5.36);
      // Frame the landing from inside the lobby while its doors are shut.
      if(phase==="Waiting for lift" || phase==="Walking" && z>-2.34)
        return new THREE.Vector3(2.85,3.38,-3.45);
      if(riders)return new THREE.Vector3(1.9,4.42,3.76);
    }
    if(visit?.host && !team.trips.has(id) && transit?.at(group.position).site.id===visit.site){
      // Keep the lens on the desk side of the hall lintel during a review.
      const host=team.actors.get(visit.host)!.group.position;
      return new THREE.Vector3(host.x-group.position.x,1.47,Math.min(3.25,Math.max(1.9,.46-group.position.z)));
    }
    if(!team.trips.has(id) && !team.visits.has(id) && !trackedTrip){
      // Look across the keyboard toward the face, even at a rotated private desk.
      const delta=new THREE.Vector3(1.44,.63,.82).applyQuaternion(group.quaternion).multiplyScalar(scale);
      const origin=transit?.at(group.position).room.position??room.position;
      return inside(group.position.clone().add(delta),group.position,origin).sub(group.position);
    }
    if(enclosed){
      const origin=transit?.at(group.position).room.position??room.position;
      const p=group.position;
      if(!transit || p.z<depth/2-1.6){
        const delta=new THREE.Vector3(p.x>origin.x?-1.77:1.77,.77,-.92).multiplyScalar(scale);
        return inside(p.clone().add(delta),p,origin).sub(p);
      }
    }
    if (!transit) return new THREE.Vector3(1.94,1.02,2.62).multiplyScalar(scale);
    const offset = new THREE.Vector3(1.7,2.2,3.65).multiplyScalar(scale);
    // Look straight through the glass between the two uprights, then turn
    // alongside the walker once they reach the promenade.
    offset.lerp(new THREE.Vector3(.12,.42,4.45), THREE.MathUtils.smoothstep(group.position.z,depth/2-4.8,depth/2-1.4));
    return offset.lerp(new THREE.Vector3(2.5,1.42,3.12), THREE.MathUtils.smoothstep(group.position.z,depth/2+1.8,depth/2+4.6));
  }
  function cutaway(tracked?: THREE.Group) {
    if (!transit) return;
    const point = tracked?.position;
    const level = point ? Math.max(0,Math.floor((point.y+1)/storey)) : tourLevel ?? active()?.site.level ?? Infinity;
    const limit = (level+1)*storey-.6;
    for (const floor of floors) floor.root.visible = floor.site.level <= level;
    for (const {group} of team.actors.values()) {
      group.visible = group===tracked || group.position.y < limit;
      // A colleague passing close to the lens shouldn't cover the subject.
      if (point && group!==tracked && group.visible && !trackedTrip?.riders?.includes(group.userData.employeeId)) {
        const eye = group.position.clone().add(new THREE.Vector3(0,1,0));
        const line = new THREE.Line3(camera.position,point.clone().add(new THREE.Vector3(0,1,0)));
        const t = line.closestPointToPointParameter(eye,true);
        if (t<.88 && line.at(t,new THREE.Vector3()).distanceTo(eye)<.57) group.visible=false;
      }
    }
    for (const cars of transit.banks) for(const {group} of cars) group.visible = group.position.y < limit || !!point && Math.abs(point.y-group.position.y)<.3;
    // Keep the patches of sun stationary while a colleague walks.
    const current=point ? transit.at(point) : floors.find(f=>f.site.level===level && f.site.wing===active()?.site.wing) ?? active();
    if(point && point.z>depth/2+2.24)lighting.focus(point,true);
    else lighting.focus(current?.room.position ?? new THREE.Vector3(),!current);
  }
  renderer.setAnimationLoop((now: number) => {
    if (now - last < 1000 / 30) return;
    const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!visible || document.hidden) return;
    if (hoverEvent) {
      updateHover(hoverEvent);
      hoverEvent = undefined;
    }
    flight?.(now);
    controls.update();
    if (bay && doorTarget !== doorLift) {
      const step = reducedMotion.matches ? 1 : delta * 0.88;
      doorLift += THREE.MathUtils.clamp(doorTarget - doorLift, -step, step);
      bay.setLift(doorLift * doorLift * (3 - 2 * doorLift));
      needsRender = true;
    }
    const animating = !paused && !reducedMotion.matches;
    const atDesk = opening && paused && !reducedMotion.matches && !team.trips.size && time===0;
    if (!needsRender && !animating && !atDesk) return;
    if (animating) time += delta * Math.sqrt(speed);
    if (data.onOfficeSecond && Math.floor(time)!==lastSecond) {
      lastSecond=Math.floor(time);
      data.onOfficeSecond(lastSecond);
    }
    if (atDesk) deskTime += delta;
    team.tick(time,deskTime);
    neighbors?.tick(time,people);
    if(enclosed)for(const wall of walls)wall.approach(people);
    for(const animate of gates) animate(people,animating ? delta*Math.sqrt(speed) : 0);
    const enRoute = [...team.trips.keys()];
    if (enRoute.join(",") !== traveling) {
      traveling = enRoute.join(",");
      onTravel?.(enRoute);
    }
    const tracked = following && team.actors.get(following);
    if (transit) {
      const entries=team.journeys();
      trackedTrip=entries.find(j=>j.id===following);
      const key=JSON.stringify(entries);
      if (key!==journeyKey) {journeyKey=key; onJourneys?.(entries);}
      cutaway(tracked ? tracked.group : undefined);
    }
    if (tracked && !flight) {
      const target = followTarget(tracked);
      if(autoAngle && trackedTrip?.riders) {
        const station=trackedTrip.meeting && stations.get(trackedTrip.meeting);
        if(station && trackedTrip.phase==="In meeting"){
          station.getWorldPosition(target);
          target.y+=1.04;
        }else{
          const partner=trackedTrip.riders.find(id=>id!==following);
          const group=partner && team.actors.get(partner)?.group;
          if(group && group.position.distanceTo(tracked.group.position)<2.8){
            target.x=(target.x+group.position.x)*.5;
            target.z=(target.z+group.position.z)*.5;
          }
        }
      }
      if (autoAngle) {
        const offset=camera.position.clone().sub(controls.target);
        const desired=followOffset(tracked.group);
        // Cut between the lobby and the glass side once the doors have
        // cleared. An interpolated orbit would pass through the car roof.
        const changeSide=desired.z*offset.z<0 && !!trackedTrip;
        offset.lerp(desired,reducedMotion.matches || changeSide?1:1-Math.exp(-8*delta));
        camera.position.copy(target).add(offset);
      }
      else camera.position.add(target.clone().sub(controls.target));
      controls.target.copy(target);
      camera.lookAt(target);
    }
    assets.animatedScreens.forEach((m, i) => {
      m.emissiveIntensity = 0.61 + Math.sin(time * .74 + i) * 0.012;
    });
    assets.leds.forEach((led, i) => {
      (led.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.4 + (Math.sin(time * 3 + i * 3) > 0.1 ? 1 : 0);
    });
    assets.tick(time);
    syncBatches?.();
    if (transit) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      batches.forEach((sync,i) => {
        const {root} = floors[i];
        // cutaway() restores level visibility before each camera pass.
        if (root.visible) root.visible = frustum.intersectsBox(floorBounds[i]);
        if (root.visible) sync();
      });
    }
    if(bay)lighting.streetShadows(controls.getDistance()>width*1.9+3 || controls.target.z < -depth/2-1);
    if(ceiling){
      const origin=(transit?.at(camera.position).room??room).position;
      const eye=camera.position;
      ceiling.visible=eye.y>origin.y && eye.y<origin.y+2.44
        && Math.abs(eye.x-origin.x)<width/2 && Math.abs(eye.z-origin.z)<depth/2;
      if(ceiling.visible)ceiling.position.copy(origin);
    }
    view.render(tracked && !flight ? controls.getDistance() : 0);
    positionTag();
    needsRender = false;
  });
  return {
    projects(items){displays.update(items);},
    display(kind){
      const floor=active()??floors[0];
      const board=displays.boards[Math.max(0,floors.indexOf(floor))][kind];
      if(!board)return;
      following=null;
      tourLevel=floor?.site.level;
      controls.minDistance=1.7;
      const center=board.getWorldPosition(new THREE.Vector3());
      const span=floors.length?3.6:2.04;
      const distance=span*.63*Math.max(9/16,1/camera.aspect)/Math.tan(camera.fov*Math.PI/360);
      const eye=board.localToWorld(new THREE.Vector3(0,.09,distance));
      fly(eye,center,true,true);
    },
    viewSite(site) {
      if (!transit) return;
      selectedSite = site;
      tourLevel = undefined;
      following = null;
      controls.minDistance=5;
      frame();
    },
    visit(id,site) {
      if (!reducedMotion.matches) team.visit(id,site);
      needsRender=true;
    },
    setWalls(opaque) {
      if(enclosed===opaque)return;
      enclosed=opaque;
      if(opaque&&!wallsBatched){
        for(const wall of walls)batchOffice(wall.shell);
        wallsBatched=true;
      }
      for(const wall of walls)wall.shell.visible=opaque;
      if(neighbors)neighbors.shell.visible=opaque;
      controls.minPolarAngle=opaque?.035:.35;
      orbitLimits(opaque || following===founderId);
      defaultPosition.copy(overview);
      if(opaque)defaultPosition.set(.25,garage?2.13:1.92,.85).multiplyScalar(width);
      if(neighbors)defaultPosition.set(targetX+3,width*(opaque?2.38:1.74),width*(opaque?1.83:2.35));
      if(following){
        autoAngle=true;
        const person=team.actors.get(following);
        if(person){
          const target=person.group.position.clone().add(new THREE.Vector3(0,1.12*person.group.scale.y,0));
          fly(target.clone().add(followOffset(person.group)),target);
        }
      } else frame();
      needsRender=true;
    },
    setDoorOpen(open) {
      doorTarget = open ? 1 : 0;
    },
    setSimulation(p, s) {
      needsRender = true;
      paused = p;
      speed = s;
    },
    select(id) {
      selectedBay=id;
      highlight(hoveredBay);
    },
    checkpoint(){
      if(initialized && !reducedMotion.matches)return {layout,travel:team.snapshot(),following,deskTime};
    },
    routine(moments) {
      const saved=data.resume;
      if(!initialized && !reducedMotion.matches && saved?.layout===layout && team.restore(saved.travel,moments)){
        time=saved.travel.clock;
        deskTime=saved.deskTime;
        initialized=true;
        needsRender=true;
        data.onResume?.(saved.following);
        return;
      }
      // Restore local room occupants immediately, but always start remote
      // visitors at their own desk so they have to take the lift.
      if(!initialized && !reducedMotion.matches && moments.some(m=>m.visitSite || m.teamMeeting || m.outside)){
        team.plan(moments.filter(m=>!m.visitSite && !m.teamMeeting && !m.outside),true);
        initialized=true;
      }
      team.plan(moments, !initialized || reducedMotion.matches);
      initialized = true;
      needsRender = true;
    },
    expressions(entries) {
      team.setExpressions(entries);
      needsRender = true;
    },
    follow(id) {
      following = id;
      autoAngle = true;
      const actor = id && team.actors.get(id);
      if (!actor) { controls.minDistance = garage ? width * 0.65 : 5; return frame(); }
      const scale = actor.group.scale.y;
      controls.minDistance = .68*scale;
      const target = actor.group.position.clone().add(new THREE.Vector3(0, 1.12*scale, 0));
      fly(target.clone().add(followOffset(actor.group)), target);
    },
    focus(index) {
      following = null;
      controls.minDistance = garage ? width * 0.65 : 5;
      if (data.size === "hacker_den") return;
      const stop = officeTours[data.size][index];
      if (!stop) return fly();
      const floor = stop.hallway ? active() ?? floors[0] : floors.find(f=>f.site.id===stop.site);
      tourLevel = floor?.site.level;
      const target = new THREE.Vector3(...stop.look);
      if (floor) target.add(floor.room.position);
      const eye=new THREE.Vector3(...stop.offset).add(target);
      fly(enclosed?inside(eye,target,floor?.room.position??room.position):eye,target,false,stop.hallway);
    },
    showUpgrade(slotId, hold = false) {
      if (!hold && reducedMotion.matches) return;
      const zone = markers.get(slotId)?.parent ?? stations.get(slotId);
      if (!zone) return;
      following = null;
      controls.minDistance = 2.8;
      // Frame the worktop from near eye level so the pot and steam read
      // against the backboard instead of disappearing into the floor.
      const coffee = garage && data.upgrades.find(u => u.slotId === slotId && u.upgradeId === "coffee_corner");
      const station=stations.get(slotId);
      if(hold && station?.getObjectByName("Compute aisle")){
        // Stay inside the entry glass, looking along the actual rack row.
        // Local coordinates also honor a rotated suite in Architect mode.
        tourLevel=active()?.site.level;
        controls.minDistance=.91;
        const center=station.localToWorld(new THREE.Vector3(0,1.19,.33));
        const eye=station.localToWorld(new THREE.Vector3(1.93,1.68,1.97));
        return fly(eye,center,true,true);
      }
      const aimHeight = coffee ? 1.19+(coffee.level-1)*.11 : station ? 1.16*station.scale.y : .95;
      const center = zone.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,aimHeight,0));
      const distance = coffee ? 3.48 + (coffee.level-1)*.43 : Math.max(4.3, new THREE.Box3().setFromObject(zone).getSize(new THREE.Vector3()).length() * .84);
      const facing = station?.rotation.y ?? 0;
      const suite=station?.userData.enclosed || station?.userData.fixture;
      // Look down past the header into the room, not through the opposite wall.
      const offset = coffee ? new THREE.Vector3(.29,.285,.93) : suite ? new THREE.Vector3(.14,.85,.64) : new THREE.Vector3(.44,.52,.88);
      const eye = center.clone().add(offset.applyAxisAngle(new THREE.Vector3(0,1,0),facing).multiplyScalar(distance));
      if(transit && station){
        // Keep the camera inside the lift bank on the near edge. Raise it
        // to retain the whole bay in view on the wide two-room floors.
        const reach=eye.clone().sub(center).length();
        eye.z=Math.min(eye.z,depth/2-.56);
        eye.x=center.x+(eye.x-center.x)*.41;
        eye.y=center.y+Math.sqrt(Math.max(0,reach*reach-(eye.x-center.x)**2-(eye.z-center.z)**2));
      }
      if(enclosed)inside(eye,center,active()?.room.position??room.position);
      if (hold) return fly(eye,center,true);
      orbitLimits(true);
      const origin = active()?.room.position ?? new THREE.Vector3();
      const home = new THREE.Vector3(targetX, targetHeight, 0).add(origin);
      const startEye = defaultPosition.clone().add(origin);
      let start: number | undefined;
      flight = now => {
        start ??= now;
        const t = (now-start)/1000;
        const weight = THREE.MathUtils.smoothstep(t,0,.95) * (1-THREE.MathUtils.smoothstep(t,2.6,3.65));
        camera.position.lerpVectors(startEye,eye,weight);
        camera.position.x += weight*(t-1.8)*.62;
        controls.target.lerpVectors(home,center,weight);
        needsRender = true;
        if (t >= 3.65) {
          orbitLimits(enclosed);
          controls.minDistance = garage ? width*.65 : 5;
          flight = undefined;
        }
      };
    },
    reveal() {
      if (reducedMotion.matches) return;
      camera.position.set(width * 0.23, width * 1.2, width * 1.72);
      frame();
    },
    zoom(direction) {
      autoAngle=false;
      flight = undefined;
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(
        offset.length() * (direction > 0 ? 0.85 : 1.18),
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.setLength(distance));
      controls.update();
    },
    neighborhood() {
      if(!bay)return;
      following=null;
      autoAngle=false;
      controls.minDistance=garage?width*.65:5;
      const center=new THREE.Vector3(0,0,-depth/2-5.3);
      fly(center.clone().add(new THREE.Vector3(7,24,30)),center);
    },
    reset() {
      tourLevel = undefined;
      following = null;
      controls.minDistance = garage ? width * 0.65 : 5;
      frame();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      intersection.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      displays.dispose();
      palette.dispose();
      assets.dispose(scene);
      view.dispose();
      lighting.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      tag.remove();
    },
  };
}
