import { finishes } from "./finishes";
import { angle, deskGrid, equipmentFit, localPoint, type Piece, type FloorPlans } from "../data/floorPlan";
import { buildCustomFloor } from "./customFloor";
import { siteOrigin, storey, transitNetwork } from "./transit";
import { departments, officeSites, seatPlan, type Assignments, type Site } from "../data/officeSites";
import { defaultDesign } from "../data/officeStyles";
import { officeWidths, floorMap } from "./architecture";
import { batchOffice, deskZones, personalDesk } from "./teamLife";
import { stageTeam, type Seat } from "./routines";
import type { Demeanor } from "./employeeActing";
import type { Moment } from "../store/teamStories";
import { officeTours } from "./officeTours";
import { buildGarage, doorAssembly, garageWidth, garageFloor, garageDesks, deskLamp } from "./garage";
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
  size: OfficeSizeId;
  design?: OfficeDesign;
  floorPlans?: FloorPlans;
  finishes?: Record<number, Partial<OfficeDesign>>;
  assignments?: Assignments;
  site?: Site;
  upgrades: InstalledUpgrade[];
  employees: { id: string; role?: keyof Assignments; name?: string; portrait?: number; away?: boolean; working: boolean }[];
  night: boolean;
  launches: number;
  wins: number;
  rounds: number;
  stake: number;
}
export type JourneyStatus = {id:string; phase:string; to:string; host?: string};
export interface OfficeSceneController {
  viewSite: (site: number) => void;
  visit: (id:string,site:number) => void;
  setSimulation: (paused: boolean, speed: number) => void;
  select: (slotId: string | null) => void;
  zoom: (direction: number) => void;
  setDoorOpen: (open: boolean) => void;
  focus: (index: number) => void;
  follow: (id: string | null) => void;
  routine: (moments: Moment[]) => void;
  expressions: (entries: [string, Demeanor][]) => void;
  showUpgrade: (slotId: string) => void;
  reveal: () => void;
  reset: () => void;
  dispose: () => void;
}
export function buildOffice(host:HTMLDivElement,data:OfficeSceneData,initiallyOpen:boolean,interactive:boolean,editSite?:number) {
  const editing=editSite!==undefined;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = data.night ? 1.05 : 1.08;
  renderer.domElement.setAttribute(
    "aria-label",
    (data.size === "hacker_den" ? "Startup garage with a rolling door, workbench and borrowed desks." : "Interactive 3D office.") +
    " Drag to orbit, scroll to zoom. " + (interactive ? "Select a teammate to check in or an area to furnish." : ""),
  );
  renderer.domElement.setAttribute("role", "img");
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const garage = data.size === "hacker_den";
  const sky = officeSites(data.size).length ? data.night ? "#172139" : "#a1c8df" : garage ? (data.night ? "#0c1830" : "#99ac8a") : (data.night ? "#26323a" : "#c6cdc0");
  scene.background = new THREE.Color(sky);
  // At a narrow aspect ratio the camera can see past the edge of the lawn.
  if (garage) scene.fog = new THREE.Fog(sky, 34, 72);
  const assets = new OfficeObjects();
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
  if (!garage && !sites.length) scene.fog = new THREE.Fog(sky, width * 2.64, width * 4.45);
  const depth = width * 0.72;
  if (sites.length) scene.fog = new THREE.Fog(sky, 135, 205);
  const theme = officeStyles[data.size];
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 210);
  const targetX = data.size === "small" ? 1.07 : 0;
  const targetHeight = { hacker_den: 0.94, house: .86, small: 0.95, half: -.4, medium: 1.1, large: 1, building: 1, campus: 1 }[data.size];
  const defaultPosition = garage ? new THREE.Vector3(
    width * 0.81, width * 0.87, width * 1.43,
  ) : new THREE.Vector3(
    width * 0.73, width * 0.85, width * 1.42,
  );
  camera.position.copy(defaultPosition);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(targetX, targetHeight, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = garage ? width * 0.65 : 5;
  controls.maxDistance = sites.length ? 165 : width * 2.65;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI * (sites.length ? .499 : 0.43);
  controls.minAzimuthAngle = -0.2;
  controls.maxAzimuthAngle = Math.PI * 0.55;
  controls.enablePan = false;
  controls.update();
  const ambient = new THREE.HemisphereLight(
    data.night ? "#93bfdc" : "#e8efed",
    "#716f58",
    data.night ? 1.0 : 1.85,
  );
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(
    data.night ? "#a6c9ec" : "#fff1d5",
    data.night ? 1.1 : 3.15,
  );
  if (garage) sun.position.set(6, 10, 5);
  else sun.position.set(width * 0.6, width * 1.2, width * 0.38);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -width,
    right: width,
    top: width,
    bottom: -width,
    near: 0.5,
    far: sites.length ? 130 : 70,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 3;
  scene.add(sun);
  const warm = new THREE.PointLight(
    "#ffd49c",
    data.night ? (garage ? 18 : 45) : 9,
    width * 1.3,
    2,
  );
  if (garage) warm.position.set(-0.9, 3.45, 0.25);
  else warm.position.set(1, 4, -2);
  scene.add(warm);
  assets.box(
    scene,
    0,
    data.size === "large" ? -8.3 : data.size === "half" ? -2.8 : -0.47,
    0,
    400,
    0.1,
    400,
    data.night ? (garage ? "#32445a" : "#182531") : theme.ground,
  );
  const bay = garage ? buildGarage(assets, room, data) : data.size === "house"
    ? doorAssembly(assets, assets.group(room, -width / 2 + 2.75 - 1.36, -depth / 2 + garageWidth * .36), data.night)
    : null;
  bay?.setLift(initiallyOpen ? 1 : 0);
  const floors = sites.filter(s=>!editing || s.id===editSite).map(site => {
    const root = new THREE.Group();
    scene.add(root);
    const level = assets.group(root,0,0);
    if(!editing)level.position.copy(siteOrigin(site,data.size==="campus",width));
    return {root,room:level,site};
  });
  let paintShell:ReturnType<typeof palette.shell> | undefined;
  function buildLevel(room:THREE.Group, data:OfficeSceneData) {
    const trim = accents[data.design?.accent ?? "Original"] || theme.trim;
    assets.box(room, 0, -0.23, 0, width + 0.3, 0.46, depth + 0.3, "#52635c");
    const concrete = garage && (!data.design || data.design.floor === "Original")
      ? assets.texture(1024, 768, garageFloor) : floorMap(assets, data.size, data.design?.floor);
    concrete.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floor = assets.mesh(
      room,
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.96 }),
      0,
      0.035,
      0,
    );
    floor.rotation.x = -Math.PI / 2;
    buildOfficeDetails(assets, room, width, depth, data);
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
      assets.box(room, 0, .097, depth / 2 - .45, width - .36, .018, .64, trim);
    }
    if (data.site) {
      if (!data.design || data.design.accent==="Original") assets.box(room,0,-.19,depth/2+.18,width+.3,.35,.07,trim);
      assets.sign(room,data.site.code,"",2.2,.95, -width/2+1.65, .65,depth/2+.24,true);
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
  const workSlots = areas.filter((s) => s.type === "workstation");
  const zones = sites.length ? seatPlan(data.employees,workSlots,data.assignments) : deskZones(data.employees, workSlots.length);
  const seats = new Map<string, Seat>();
  const stations = new Map<string, THREE.Group>();
  const privateDesks=new Map<string,ReturnType<OfficeObjects["desk"]>>();
  const gates=editing ? [] : Object.entries(data.floorPlans ?? {}).map(([key,items])=>{
    const level=floors.find(f=>f.site.id===Number(key))?.room??room;
    const animate=buildCustomFloor(assets,level,data.size,items,stations,privateDesks);
    for(const child of level.children) {
      const piece=child.userData.pieceId && items.find(p=>p.id===child.userData.pieceId);
      if(piece && child instanceof THREE.Group)register(piece,child);
    }
    return animate;
  });
  for (const slot of areas) {
    if(editing && (slot.site??0)!==editSite)continue;
    const x = ((slot.x + slot.width / 2) / 100 - 0.5) * (width - 1.4);
    const z = ((slot.y + slot.height / 2) / 100 - 0.5) * (depth - 1.4);
    const installed = data.upgrades.find((u) => u.slotId === slot.id);
    const upgrade = installed && getUpgradeById(installed.upgradeId);
    const parent = floors.find(f=>f.site.id === slot.site)?.room ?? floors[0]?.room ?? room;
    const trim = accents[(slot.site && data.finishes?.[slot.site]?.accent) || data.design?.accent || "Original"] || theme.trim;
    const plan=data.floorPlans?.[slot.site??0];
    const piece=plan?.find(p=>p.id===slot.id);
    if(plan && slot.type!=="workstation" && !piece) continue;
    const zone = assets.group(parent, piece?.x??x, piece?.z??z);
    zone.userData.slotId = slot.id;
    clickable.push(zone);
    const marker = assets.box(
      zone,
      0,
      0.055,
      0,
      piece ? (piece.turn%2?piece.d:piece.w) : Math.max(1.5, (slot.width / 100) * (width - 2)),
      0.018,
      piece ? (piece.turn%2?piece.w:piece.d) : Math.max(1.1, (slot.height / 100) * (depth - 2)),
      "#93a28b",
    );
    marker.material = new THREE.MeshStandardMaterial({
      color: "#93a28b",
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    marker.receiveShadow = true;
    markers.set(slot.id, marker);
    if(plan && slot.type==="workstation") marker.visible=false;
    if ((!plan || piece) && installed && (!garage || data.design && data.design.accent !== 'Original')) {
      const span = piece ? (piece.turn%2 ? piece.d : piece.w) : (slot.width / 100) * (width - 2);
      const length = piece ? (piece.turn%2 ? piece.w : piece.d) : (slot.height / 100) * (depth - 2);
      const accent = ["#b38650", "#61cec5", "#f7ca55"][installed.level - 1] ?? "#f7ca55";
      assets.box(zone, 0, 0.043, 0, span, 0.012, length, trim);
      for (const side of [-1, 1]) {
        assets.box(zone, 0, 0.052, side * (length / 2 - 0.085), span - 0.13, 0.009, 0.055, accent);
        assets.box(zone, side * (span / 2 - 0.085), 0.052, 0, 0.055, 0.009, length - 0.13, accent);
      }
      const edge = length / 2;
      for (let i = 0; i < installed.level; i++) {
        const x = (i - (installed.level - 1) / 2) * 0.27;
        assets.box(zone, x, 0.09, edge, 0.19, 0.045, 0.19, "#ffc658").rotation.y = Math.PI / 4;
      }
    }
    if (slot.type === "workstation") {
      const members = zones[workSlots.indexOf(slot)];
      if (slot.site && !plan) {
        const labels = Object.entries(data.assignments ?? {}).filter(([,id])=>id===slot.id)
          .map(([role])=>departments[role as keyof Assignments]);
        const title = labels.length ? labels.join(" / ") : slot.name;
        const badge = assets.sign(zone,title.toUpperCase(), members.length + " DESKS ASSIGNED", 3.3,1.17,0,.096,2.4,true);
        badge.rotation.x = -Math.PI/2;
      }
      const tables = garage ? garageDesks(members.length) : null;
      const count = tables?.count ?? Math.max(2, members.length);
      const {cols,rows,scale}=deskGrid(slot,count,width,garage);
      const cluster = assets.group(zone, 0, garage ? -0.44 : -0.33);
      cluster.scale.setScalar(scale);
      for (let i = 0; i < count; i++) {
        const desk = assets.desk(
          cluster,
          ((i % cols) - (cols - 1) / 2) * 1.95,
          (Math.floor(i / cols) - (rows - 1) / 2) * 2.15,
          i,
          !!upgrade && upgrade.id !== "basic_desks",
          upgrade?.id === "standing_desks",
        );
        const seat=plan?.find(p=>p.id===slot.id+"/"+i);
        if(seat) {
          const center=localPoint(seat,0,-.35*scale);
          desk.group.position.set((center.x-x)/scale,0,(center.z-z-cluster.position.z)/scale);
          desk.group.rotation.y=angle(seat);
          if(installed) {
            assets.box(desk.group,0,.047,.35,1.84,.014,1.9,trim);
            for(let j=0;j<installed.level;j++) assets.box(desk.group,-.74+j*.18,.063,1.17,.105,.015,.105,"#ffd47c").rotation.y=Math.PI/4;
          }
        }
        if (garage && upgrade?.id === "basic_desks") {
          if (!seat) desk.group.rotation.y = i % 2 ? -0.07 : 0.06;
          if (i === 0) deskLamp(assets, desk.group, data.night);
        }
        if (upgrade?.id === "pod_workstations") {
          assets.box(desk.group, 0, 0.8, -0.5, 1.84, 1.55, 0.09, "#305464");
          for (const side of [-1, 1])
            assets.box(desk.group, side * 0.88, 0.8, 0.28, 0.07, 1.52, 1.52, "#528889");
        }
        const employee = members[i];
        const officeDesk=employee && privateDesks.get(employee.id);
        const home=officeDesk??desk;
        if (employee && (!garage||officeDesk))
          personalDesk(assets,home.group,employee,home.standing,!!officeDesk || !!upgrade && upgrade.id !== "basic_desks");
        if (installed && installed.level > 1 && !garage) {
          const armature = assets.group(desk.group, -0.09, -0.13);
          armature.position.y = desk.standing ? 0.3 : 0;
          deskLamp(assets, armature, false);
        }
        if(seat)register(seat,desk.group);
        if (employee && !employee.away) seats.set(employee.id, { portrait: employee.portrait, desk: home.group, chair: home.chair, standing: home.standing, working: employee.working });
      }
    } else if (upgrade) {
      // Keep upgrades and their occupants proportionate in narrow slots.
      const spanX = slot.width * (width - 1.4) / 100;
      const spanZ = slot.height * (depth - 1.4) / 100;
      const game = upgrade.id === "game_corner";
      const rack = ["server_closet", "server_room", "it_closet", "storage_closet"].includes(upgrade.id);
      const equipment = assets.group(zone, 0, 0);
      const fit=equipmentFit(upgrade.id,spanX,spanZ);
      const footprintX=fit.w;
      equipment.rotation.y=piece ? angle(piece) : -fit.turn*Math.PI/2;
      equipment.scale.setScalar(fit.scale);
      stations.set(slot.id, equipment);
      // Fit the equipment to the room with matching skirting and task lights.
      if (rack || (upgrade.slotType === "amenity" && !game)) {
        const back = rack ? -.54 : -.59;
        assets.box(equipment, 0, 1.05, back, footprintX, 2.06, .08, trim);
        assets.box(equipment, 0, 2.12, back+.13, footprintX, .075, .42, trim);
        assets.box(equipment, 0, 2.07, back+.26, footprintX-.17, .035, .07, "#fff4ce").material = assets.glow("#fff4ce");
      }
      switch (upgrade.id) {
        case "server_closet":
        case "server_room":
        case "it_closet":
          {
            const twin = upgrade.id === "server_room" || (installed?.level ?? 1) > 1;
            assets.server(equipment, twin ? -.43 : 0, 0, twin ? 2 : 1);
            if (upgrade.id === "it_closet" && !twin) {
              for (let i=0; i<4; i++)
                assets.box(equipment, -.51, .38+i*.29, -.1, .19, .17, .49, "#c79861");
            }
          }
          break;
        case "coffee_corner":
        case "snack_bar":
        case "full_kitchen":
          assets.coffee(equipment, 0, 0, upgrade.id === "full_kitchen");
          if (upgrade.id === "snack_bar") {
            for (let j=0;j<5;j++) {
              assets.box(equipment,.18+j*.13,1.1,-.21,.11,.27,.18,["#ec7d44","#fac355","#60b99b"][j%3]);
              assets.cylinder(equipment,.48+j*.085,1.06,.22,.036,.036,.18,"#bf4241");
            }
          }
          if (installed && installed.level > 1) {
            for (const x of [-0.8, 0.8])
              assets.box(equipment, x, 1.44, -0.34, 0.06, 1.08, 0.06, "#81472d");
            assets.box(equipment, 0, 1.89, -0.21, 1.76, 0.08, 0.4, "#edac60");
            for (let j = 0; j < 5; j++)
              assets.cylinder(equipment, j * 0.32 - 0.64, 2.07, -0.2, 0.1, 0.12, 0.28,
                ["#e0a949", "#91aba2", "#ec7157"][j % 3]);
          }
          break;
        case "meeting_booth":
        case "conference_room":
          assets.meeting(equipment, 0, 0);
          if (upgrade.id === "conference_room") {
            assets.box(equipment, 0, 1.58, -1.29, 2.42, 1.41, 0.08, "#253448");
            assets.sign(equipment, "QUARTERLY", "BOARD MEETING", 2.26, 1.26, 0, 1.58, -1.23, true);
          }
          break;
        case "exec_office":
          assets.desk(equipment, 0, -0.27, 0, true);
          assets.plant(equipment, 1.21, -0.4);
          break;
        case "lobby":
        case "reception_desk":
          assets.box(equipment, 0, 0.57, -0.13, 2.42, 1.08, 0.93, "#254e50");
          assets.box(equipment, 0, 1.14, -0.13, 2.56, 0.09, 1.04, "#f2b555");
          assets.sign(equipment, "AI LAB", "RECEPTION", 1.61, 0.78, 0, 0.6, 0.35, true);
          assets.monitor(equipment, -0.51, 1.18, -0.23, 0);
          assets.mug(equipment, 0.61, 1.18, 0);
          break;
        case "storage_closet":
          assets.storage(equipment, 0, 0);
          break;
        case "gym_corner":
        case "full_gym": {
          assets.box(equipment, 0, 0.12, 0, 0.85, 0.16, 1.75, "#414b50");
          for (const a of [-0.4, 0.4])
            assets.box(
              equipment,
              a,
              0.8,
              -0.65,
              0.05,
              1.5,
              0.05,
              "#687570",
              0.4,
              0.7,
            );
          assets.box(equipment, 0, 1.45, -0.65, 0.95, 0.1, 0.4, "#333e40");
          if (upgrade.id === "full_gym") {
            for (const x of [.64,1.04]) assets.box(equipment,x,.55,0,.05,1.06,1.37,trim);
            for (let j=0;j<4;j++) {
              assets.cylinder(equipment,.84,.84,j*.32-.48,.048,.048,.56, "#9fa5a6").rotation.z=Math.PI/2;
              for(const x of [.61,1.07])assets.cylinder(equipment,x,.84,j*.32-.48,.13,.13,.11,"#324049").rotation.z=Math.PI/2;
            }
          }
          break;
        }
        case "meditation_space":
          assets.plant(equipment, -0.7, -0.4);
          assets.cylinder(equipment, 0.3, 0.1, 0.2, 0.45, 0.45, 0.15, "#9fa58c");
          break;
        case "game_corner": {
          equipment.userData.tableTennis = true;
          for (const x of [-0.64,0.64]) for (const z of [-0.42,0.42])
            assets.box(equipment,x,0.46,z,0.07,0.82,0.07,"#2d4943");
          assets.box(equipment, 0, 0.88, 0, 1.85, 0.025, 1.13, "#507b71");
          assets.box(equipment, 0, 0.98, 0, 0.015, 0.18, 1.1, "#d8ddd3");
          break;
        }
        default:
          assets.sofa(equipment, 0, 0, trim);
          assets.box(equipment, 0, .96, -.64, 2.4, 1.9, .12, trim);
          for (let i=0; i<8; i++) assets.box(equipment,i*.29-1,1.41,-.56,.18,.78,.06,"#a77856");
          assets.box(equipment, 0, 1.92, -.23, 2.41, .11, .96, trim);
      }
      if(piece)register(piece,zone);
    } else {
      const offset = data.size !== "hacker_den" && stageVacantArea(assets, zone, slot, width, depth);
      const pin = assets.group(zone, offset ? offset.x : 0, offset ? offset.z : 0);
      assets.cylinder(pin, 0, 0.1, 0, 0.33, 0.33, 0.042, "#23423d");
      assets.box(pin, 0, 0.13, 0, 0.43, 0.025, 0.088, "#f4ffb9");
      assets.box(pin, 0, 0.13, 0, 0.088, 0.025, 0.43, "#f4ffb9");
    }
  }
  return {renderer,scene,camera,controls,assets,room,floors,sites,garage,width,depth,sun,warm,markers,stations,seats,gates,clickable,bay,defaultPosition,targetX,targetHeight,palette,models,paintShell};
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
  const {renderer,scene,camera,controls,assets,room,floors,sites,garage,width,depth,sun,warm,markers,stations,seats,gates,clickable,bay,defaultPosition,targetX,targetHeight,palette}=buildOffice(host,data,initiallyOpen,!!onTalk);
  let doorTarget = initiallyOpen ? 1 : 0;
  let doorLift = doorTarget;
  if (bay) {
    bay.door.userData.slotId = "garage-door";
    clickable.push(bay.door);
  }
  const transit = floors.length ? transitNetwork(assets, room, floors, width,depth) : undefined;
  const team = stageTeam(assets, room, width, depth, seats, stations, transit);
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
  const batches = floors.map(f => batchOffice(f.root));
  const syncBatches = garage || transit ? undefined : batchOffice(room);
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enable(1);
  const pointer = new THREE.Vector2();
  let down = { x: 0, y: 0 };
  const pick = (event: PointerEvent) => {
    if (!onSelect) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      (-(event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(clickable.filter(node => {
      for (let part:THREE.Object3D|null=node; part; part=part.parent) if (!part.visible) return false;
      return true;
    }), true);
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      while (object && object.visible) {
        if (object.userData.employeeId || object.userData.slotId) return object.userData;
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
  const pointerMove = (e: PointerEvent) => {
    const hit = pick(e);
    hovered = hit?.employeeId;
    positionTag();
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };
  const leave = () => { hovered = undefined; positionTag(); };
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
  controls.addEventListener("start", () => { flight = undefined; autoAngle = false; });
  function fly(position = defaultPosition, target = new THREE.Vector3(targetX, targetHeight, 0)) {
    const from = camera.position.clone();
    const look = controls.target.clone();
    let start: number | undefined;
    flight = now => {
      start ??= now;
      const progress = reducedMotion.matches ? 1 : THREE.MathUtils.smoothstep(now - start, 0, 880);
      camera.position.lerpVectors(from, position, progress);
      controls.target.lerpVectors(look, target, progress);
      needsRender = true;
      if (progress === 1) flight = undefined;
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
    const offset = campus ? new THREE.Vector3(6,28,72) : new THREE.Vector3(10,7,Math.max(38,height*1.73));
    fly(center.clone().add(offset),center);
  }
  function followOffset(group:THREE.Group) {
    const scale = group.scale.y;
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
      if (point && group!==tracked && group.visible) {
        const eye = group.position.clone().add(new THREE.Vector3(0,1,0));
        const line = new THREE.Line3(camera.position,point.clone().add(new THREE.Vector3(0,1,0)));
        const t = line.closestPointToPointParameter(eye,true);
        if (t<.88 && line.at(t,new THREE.Vector3()).distanceTo(eye)<.57) group.visible=false;
      }
    }
    for (const cars of transit.banks) for(const {group} of cars) group.visible = group.position.y < limit || !!point && Math.abs(point.y-group.position.y)<.3;
    const origin = point ?? active()?.room.position ?? new THREE.Vector3();
    sun.target.position.copy(origin);
    sun.target.updateMatrixWorld();
    sun.position.set(width*.6,width*1.2,width*.38).add(origin);
    warm.position.set(1,4,-2).add(origin);
  }
  renderer.setAnimationLoop((now: number) => {
    if (now - last < 1000 / 30) return;
    const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!visible || document.hidden) return;
    flight?.(now);
    controls.update();
    if (bay && doorTarget !== doorLift) {
      const step = reducedMotion.matches ? 1 : delta * 0.88;
      doorLift += THREE.MathUtils.clamp(doorTarget - doorLift, -step, step);
      bay.setLift(doorLift * doorLift * (3 - 2 * doorLift));
      needsRender = true;
    }
    const animating = !paused && !reducedMotion.matches;
    if (!needsRender && !animating) return;
    if (animating) time += delta * Math.sqrt(speed);
    team.tick(time);
    for(const animate of gates) animate(people,animating ? delta*Math.sqrt(speed) : 0);
    const enRoute = [...team.trips.keys()];
    if (enRoute.join(",") !== traveling) {
      traveling = enRoute.join(",");
      onTravel?.(enRoute);
    }
    const tracked = following && team.actors.get(following);
    if (transit) {
      const entries: JourneyStatus[] = [];
      for (const [id,trip] of team.trips) if (trip.journey) entries.push({id,
        phase:trip.journey.sample(time).phase, to:trip.journey.target.code, host:team.visits.get(id)?.host});
      for (const [id,visit] of team.visits) if (!entries.some(e=>e.id===id))
        entries.push({id,phase:team.trips.has(id) ? "Walking" : "Visiting",host:visit.host,to:sites.find(s=>s.id===visit.site)!.code});
      const key=JSON.stringify(entries);
      if (key!==journeyKey) {journeyKey=key; onJourneys?.(entries);}
      cutaway(tracked ? tracked.group : undefined);
    }
    if (tracked && !flight) {
      const target = tracked.group.position.clone().add(new THREE.Vector3(0, 1.12*tracked.group.scale.y, 0));
      if (transit && autoAngle) camera.position.copy(target).add(followOffset(tracked.group));
      else camera.position.add(target.clone().sub(controls.target));
      controls.target.copy(target);
      camera.lookAt(target);
    }
    assets.animatedScreens.forEach((m, i) => {
      m.emissiveIntensity = 0.45 + Math.sin(time * 1.5 + i) * 0.08;
    });
    assets.leds.forEach((led, i) => {
      (led.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.4 + (Math.sin(time * 3 + i * 3) > 0.1 ? 1 : 0);
    });
    assets.steam.forEach((puff, i) => {
      puff.position.y = 1.35 + ((time * 0.16 + i * 0.13) % 0.45);
      (puff.material as THREE.MeshBasicMaterial).opacity =
        0.23 * (1 - (puff.position.y - 1.35) / 0.45);
    });
    assets.tick(time);
    syncBatches?.();
    batches.forEach((sync,i)=>{ if (floors[i].root.visible) sync(); });
    renderer.render(scene, camera);
    positionTag();
    needsRender = false;
  });
  return {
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
    setDoorOpen(open) {
      doorTarget = open ? 1 : 0;
    },
    setSimulation(p, s) {
      needsRender = true;
      paused = p;
      speed = s;
    },
    select(id) {
      needsRender = true;
      markers.forEach((mesh, slotId) => {
        const material = mesh.material as THREE.MeshStandardMaterial;
        material.color.set(slotId === id ? "#bad978" : "#93a28b");
        material.opacity = slotId === id ? 0.6 : 0.15;
      });
    },
    routine(moments) {
      team.plan(moments, (!transit && !gates.length && (!initialized || paused)) || reducedMotion.matches);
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
      controls.minDistance = 1.35*scale;
      const target = actor.group.position.clone().add(new THREE.Vector3(0, 1.12*scale, 0));
      fly(target.clone().add(followOffset(actor.group)), target);
    },
    focus(index) {
      following = null;
      controls.minDistance = garage ? width * 0.65 : 5;
      if (data.size === "hacker_den") return;
      const stop = officeTours[data.size][index];
      if (!stop) return fly();
      const floor = floors.find(f=>f.site.id===stop.site);
      tourLevel = floor?.site.level;
      const target = new THREE.Vector3(...stop.look);
      if (floor) target.add(floor.room.position);
      fly(new THREE.Vector3(...stop.offset).add(target), target);
    },
    showUpgrade(slotId) {
      if (reducedMotion.matches) return;
      const zone = markers.get(slotId)?.parent;
      if (!zone) return;
      following = null;
      controls.minDistance = 2.8;
      const center = zone.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.95,0));
      const distance = Math.max(4.3, new THREE.Box3().setFromObject(zone).getSize(new THREE.Vector3()).length() * .84);
      const eye = center.clone().add(new THREE.Vector3(.44,.52,.88).multiplyScalar(distance));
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
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      palette.dispose();
      assets.dispose(scene);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.remove();
      tag.remove();
    },
  };
}
