import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { inflateSync } from "three/addons/libs/fflate.module.js";
import template from "./employeeMesh.json";
import complexions from "../data/employeeSkin.json";
import { staffPortraitIds } from "../data/staffPortraits";
import { employeeRig } from "./employeeRig";
import { surfaceBytes } from "./employeeSurface";
import { OfficeObjects } from "./officeObjects";

afterEach(() => { vi.restoreAllMocks(); });

function deferredSheets() {
  const requests: { url: string; texture: THREE.Texture; succeed(): void; fail(): void }[] = [];
  vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation((url, onLoad, _, onError) => {
    const texture = new THREE.Texture<HTMLImageElement>();
    requests.push({ url, texture, succeed: () => onLoad?.(texture), fail: () => onError?.(new Error(url)) });
    return texture;
  });
  return requests;
}

// Exercise Three's material hook without creating a WebGL context in jsdom.
function employeeShader(material: THREE.MeshStandardMaterial) {
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}
const uniforms = (material: THREE.MeshStandardMaterial) => employeeShader(material).uniforms;

it("passes the monitor direction and cornea from skinning to Three's fragment lighting", () => {
  const assets = new OfficeObjects();
  const { vertexShader, fragmentShader } = employeeShader(assets.staffMaterial(-1));
  expect(vertexShader).toMatch(/vDisplay\s*=\s*normalize\([^;]*toScreen/);
  expect(vertexShader).toMatch(/vCornea\s*=\s*[^;]*vDetail/);
  expect(vertexShader).not.toMatch(/\b(getIBLRadiance|outgoingLight|reflect)\b/);
  // Adjust the corneal normal before lighting. Sample probes only in offices
  // with an environment map, leaving studio and one-on-one views valid.
  expect(fragmentShader).toMatch(/<normal_fragment_maps>.*normal\s*=\s*[^;]*vCornea.*<lights_fragment_begin>/s);
  expect(fragmentShader).toMatch(/#ifdef USE_ENVMAP[^#]*getIBLRadiance\(/);
  expect(fragmentShader).toMatch(/normalize\(vDisplay\).*outgoingLight\s*\+=\s*glow/s);
  expect(fragmentShader).toMatch(/reflect\([^;]*vCornea/);
  assets.dispose(new THREE.Group());
});

// Build all six sheets in one asset cache to verify sharing across the roster.
it("covers all 150 portraits with skin and lip swatches and one shared material per sheet", { timeout: 20_000 }, async () => {
  const requests = deferredSheets();
  const assets = new OfficeObjects(), room = new THREE.Group();
  const portraits = [...Array.from({ length: 50 }, (_, i) => i), ...staffPortraitIds];
  expect(portraits).toHaveLength(150);
  expect(complexions).toHaveLength(portraits.length);
  const pages = new Set<THREE.MeshStandardMaterial>();
  for (const [i, portrait] of portraits.entries()) {
    const swatch = expect.stringMatching(/^#[0-9a-f]{6}$/i);
    expect(complexions[i]).toEqual([swatch, swatch]);
    const material = assets.staffMaterial(i);
    pages.add(material);
    expect(material).toBe(assets.staffMaterial(i - i % 25));

    // Inspect the first and last rig on each sheet, including the change
    // from numbered portraits to staff IDs. Zero is reserved for legacy rigs.
    if (i % 25 !== 0 && i % 25 !== 24) continue;
    const { mesh } = employeeRig(assets, room, "worker", portrait);
    expect(mesh.material).toBe(material);
    const { tailoring, color, position } = mesh.geometry.attributes;
    const tiles = new Set<number>();
    let skin: number[] | undefined;
    for (let v = 0; v < tailoring.count; v++) {
      if (tailoring.getZ(v) === 1) tiles.add(Math.round(tailoring.getX(v) * 255));
      if (!skin && position.getY(v) < .45 && tailoring.getZ(v) === surfaceBytes("skin")[2] / 255) {
        skin = [color.getX(v), color.getY(v), color.getZ(v)];
      }
    }
    expect([...tiles], String(portrait)).toEqual([i % 25 + 1]);
    const linear = new THREE.Color(complexions[i][0]).toArray();
    expect(skin, String(portrait)).toEqual(linear.map(channel => Math.round(channel * 255) / 255));
  }
  expect(pages.size).toBe(6);
  expect(requests).toHaveLength(6);
  const sheets = import.meta.glob("/public/team/skin-*.jpg", { query: "?url" });
  for (const [page, request] of requests.entries()) {
    expect(request.url).toBe(`/team/skin-${page}.jpg`);
    expect(sheets["/public" + request.url]).toBeDefined();
    expect(request.texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(request.texture.flipY).toBe(false);
    request.succeed();
  }
  await assets.whenSkinsReady();
  assets.dispose(room);
});

it("refreshes a paused view when a sheet arrives and keeps vertex colors if another fails", async () => {
  const requests = deferredSheets();
  const assets = new OfficeObjects();
  const first = assets.staffMaterial(0), second = assets.staffMaterial(25);
  const a = uniforms(first), b = uniforms(second);
  expect(a.hasFaceSheet.value).toBe(0);
  expect(a.faceSheet.value).toBeNull();
  // The office attaches this callback after the team has been built.
  const redraw = vi.fn();
  assets.onTextureReady = redraw;
  const ready = assets.whenSkinsReady();
  requests[1].succeed();
  expect(redraw).toHaveBeenCalledOnce();
  expect(b.hasFaceSheet.value).toBe(1);
  expect(b.faceSheet.value).toBe(requests[1].texture);
  expect(uniforms(second).faceSheet.value).toBe(requests[1].texture);
  requests[0].fail();
  await ready;
  expect(first.vertexColors).toBe(true);
  expect(a.hasFaceSheet.value).toBe(0);
  expect(a.faceSheet.value).toBeNull();
  expect(redraw).toHaveBeenCalledOnce();
  assets.dispose(new THREE.Group());
});

it("settles outstanding loads on teardown and ignores late arrivals for detached staff", async () => {
  const requests = deferredSheets();
  const assets = new OfficeObjects(), room = new THREE.Group();
  const active = uniforms(employeeRig(assets, room, "present", 0).mesh.material);
  const detached = uniforms(assets.staffMaterial(25));
  const released = requests.map(({ texture }) => vi.spyOn(texture, "dispose"));
  requests[0].succeed();
  const redraw = vi.fn();
  assets.onTextureReady = redraw;
  const ready = assets.whenSkinsReady();
  assets.dispose(room);
  for (const release of released) expect(release).toHaveBeenCalledOnce();
  await ready;
  requests[1].succeed();
  expect(redraw).not.toHaveBeenCalled();
  expect(active.faceSheet.value).toBeNull();
  expect(detached.faceSheet.value).toBeNull();
  expect(detached.hasFaceSheet.value).toBe(0);
});

it("uses only vertex tones for an employee without a portrait", async () => {
  const requests = deferredSheets();
  const assets = new OfficeObjects(), room = new THREE.Group();
  const { mesh } = employeeRig(assets, room, "legacy");
  await assets.whenSkinsReady();
  expect(requests).toHaveLength(0);
  expect(uniforms(mesh.material).hasFaceSheet.value).toBe(0);
  assets.dispose(room);
});

it.each([1, 6])("keeps the lips attached to the mouth through a smile on portrait %i", portrait => {
  deferredSheets();
  const assets = new OfficeObjects(), room = new THREE.Group();
  const { mesh } = employeeRig(assets, room, "smile", portrait);
  const { tailoring, hairTangent, position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const upper: number[] = [], lower: number[] = [], mouth: number[] = [];
  let cheekLift = 0;
  for (let i = 0; i < tailoring.count; i++) {
    const finish = Math.round(tailoring.getW(i) * 255);
    if (finish === 12) upper.push(i);
    if (finish === 13) lower.push(i);
    if (finish === 44) mouth.push(i);
    if (tailoring.getZ(i) === 1)
      cheekLift = Math.max(cheekLift, Math.min(hairTangent.getY(i), hairTangent.getZ(i)));
  }
  expect(cheekLift).toBeGreaterThan(0);
  const cols = mouth.length / 2;
  expect(cols).toBeGreaterThan(2);
  const margins = [...lower.slice(-cols), ...upper.slice(0, cols)];
  // Both independent edges need the same rest pose, Blender key and bone
  // influences on either side of the seam, including the mouth corners.
  for (const attr of [position, hairTangent, skinIndex, skinWeight]) {
    const row = (v: number) => attr.array.slice(v * attr.itemSize, (v + 1) * attr.itemSize);
    expect(mouth.map(row)).toEqual(margins.map(row));
  }
  expect(hairTangent.getY(mouth[Math.floor(cols / 2)])).toBeLessThan(0);
  expect(hairTangent.getY(mouth[cols + Math.floor(cols / 2)])).toBeGreaterThan(0);
  assets.dispose(room);
});

it("stores one occlusion value per base vertex and one visibility value per hair ring", () => {
  const bytes = (s: string) => inflateSync(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  const shading = bytes(template.skinOcclusion);
  expect(shading.length * 10).toBe(bytes(template.parts.base[0]).length);
  expect(Object.keys(template.visibility).sort()).toEqual(Object.keys(template.strands).sort());
  for (const part of Object.keys(template.strands) as (keyof typeof template.strands)[]) {
    const rings = template.strands[part].reduce((total, [, size, sides]) => total + size / sides, 0);
    const visibility = bytes(template.visibility[part]);
    expect(visibility.length, part).toBe(rings);
    expect(visibility.every(n => n <= 15), part).toBe(true);
  }
});

it.each([0, 1, 2, 3, 4, 6, 8, "staff-14"] as const)("keeps lips on their own strip and follows fitted hair strands for %s", portrait => {
  deferredSheets();
  const assets = new OfficeObjects(), room = new THREE.Group();
  try {
    const { mesh, features } = employeeRig(assets, room, "close-up", portrait);
    const { detail, tailoring, hairTangent, skinWeight, skinIndex } = mesh.geometry.attributes;
    const tiles = new Set<number>(), mouthEdges = new Set<number>();
    const moving = new Set<string>(), exposure = new Set<number>(), shadows = new Set<number>();
    let upper = 0, lower = 0, invalid = 0, strands = 0, directed = 0;
    for (let i = 0; i < tailoring.count; ++i) {
      const finish = Math.round(tailoring.getW(i) * 255);
      if (tailoring.getZ(i) === 1 || finish === 12 || finish === 13)
        tiles.add(Math.round(tailoring.getX(i) * 255));
      if (tailoring.getZ(i) === 1) {
        const packed = Math.round(tailoring.getY(i) * 255);
        if ((packed & 7) !== features.beard) invalid++;
        shadows.add(packed >> 3);
      }
      const y = detail.getY(i) / 16;
      if (finish === 12) { upper++; if (y < 0 || y > 8) invalid++; }
      if (finish === 13) { lower++; if (y > 0 || y < -8) invalid++; }
      if (finish === 44) mouthEdges.add(y);
      if (finish === 68) {
        strands++;
        const light = (Math.hypot(detail.getX(i), detail.getY(i)) - 1024) / 192;
        if (light < -.01 || light > 15.01 || Math.abs(light - Math.round(light)) > .01) invalid++;
        exposure.add(Math.round(light));
        if (skinWeight.getY(i) > 0) {
          moving.add(mesh.skeleton.bones[skinIndex.getX(i)].name);
          moving.add(mesh.skeleton.bones[skinIndex.getY(i)].name);
        }
        const len = Math.hypot(hairTangent.getX(i), hairTangent.getY(i), hairTangent.getZ(i));
        if (Math.abs(1 - len) < .01) directed++;
      }
    }
    expect(tiles.size).toBe(1);
    expect(Math.min(upper, lower)).toBeGreaterThan(0);
    expect(invalid).toBe(0);
    expect(mouthEdges).toEqual(new Set([-1, 1]));
    expect(shadows.size).toBeGreaterThan(3);
    expect(exposure.size).toBeGreaterThan(1);
    if (portrait === 4 || portrait === 6 || portrait === 8) {
      expect(moving).toEqual(new Set(["head", "temple.L", "temple.R"]));
    }
    // A few tips may collapse to one point after quarter-millimetre packing.
    expect(directed / strands).toBeGreaterThan(.995);
  } finally {
    assets.dispose(room);
  }
});
