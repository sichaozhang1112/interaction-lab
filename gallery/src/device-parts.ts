import * as THREE from "three";
import { createModelMaterial } from "./print-stage";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Point = [number, number, number];
export interface GalleryDevice {
  root: THREE.Group;
  shell: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  inspect(open: boolean): void;
  press(action: string): void;
  keyboard(event: KeyboardEvent): boolean;
  update(dt: number): boolean;
}

// A shallow height field breaks up the reflection on molded surfaces.
let grain: THREE.DataTexture | undefined;
function surfaceGrain() {
  if (grain) return grain;
  const size = 128;
  const pixels = new Uint8Array(size * size);
  let seed = 4291;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  grain = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

export function acrylic(color: number, roughness: number) {
  return createModelMaterial({
    color,
    vertexColors: false,
    roughness,
    transmission: 0.9,
    thickness: 0.18,
    envMapIntensity: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: roughness,
    bumpMap: surfaceGrain(),
    bumpScale: 0.007,
  });
}

export function finish(
  color: number,
  roughness: number,
  metalness: number,
  relief = 0,
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    bumpMap: relief ? surfaceGrain() : null,
    bumpScale: relief,
  });
}

export function part<M extends THREE.Material>(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: M,
  at: Point,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

export function block<M extends THREE.Material>(
  parent: THREE.Object3D,
  material: M,
  at: Point,
  size: Point,
  bevel = 0.045,
) {
  return part(parent, new RoundedBoxGeometry(...size, 2, bevel), material, at);
}

export function cylinder<M extends THREE.Material>(
  parent: THREE.Object3D,
  material: M,
  at: Point,
  radius: number,
  length: number,
  axis: "x" | "y" | "z" = "y",
) {
  const mesh = part(
    parent,
    new THREE.CylinderGeometry(radius, radius, length, 32),
    material,
    at,
  );
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function tubing(
  parent: THREE.Object3D,
  material: THREE.Material,
  points: Point[],
  radius: number,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  );
  return part(
    parent,
    new THREE.TubeGeometry(curve, points.length * 5, radius, 8, false),
    material,
    [0, 0, 0],
  );
}

export function canvasSurface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    canvas,
    ctx,
    texture,
    material: new THREE.MeshBasicMaterial({ map: texture }),
  };
}

export function legend(text: string, background = "#202528", ink = "#edeae1") {
  const { ctx, texture, material } = canvasSurface(128, 128);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${text.length > 1 ? 48 : 76}px system-ui, sans-serif`;
  ctx.fillText(text, 64, 65, 112);
  texture.needsUpdate = true;
  return material;
}

/** A pressed key moves with its legend, and returns even if another key is struck. */
export class DeviceKeys {
  private readonly keys = new Map<string, { group: THREE.Group; y: number }>();
  private readonly strokes = new Map<string, number>();

  add(parent: THREE.Object3D, id: string, at: Point) {
    const group = new THREE.Group();
    group.position.set(...at);
    group.userData.control = id;
    this.keys.set(id, { group, y: at[1] });
    parent.add(group);
    return group;
  }
  strike(id: string) {
    const key = this.keys.get(id);
    if (!key) return;
    key.group.position.y = key.y - 0.065;
    this.strokes.set(id, 0);
  }
  update(dt: number) {
    const moving = this.strokes.size > 0;
    for (const [id, age] of this.strokes) {
      const key = this.keys.get(id)!;
      const next = Math.min(1, age + dt / 0.16);
      key.group.position.y = key.y - 0.065 * (1 - next) ** 2;
      if (next === 1) this.strokes.delete(id);
      else this.strokes.set(id, next);
    }
    return moving;
  }
}
