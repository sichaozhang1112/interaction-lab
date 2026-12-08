import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import type { Vec3 } from "./butterfly-motion";
import { createModelMaterial } from "./print-stage";
import { PrintedSky } from "./printed-sky";
import { crosswind, meadowBreeze, windblown } from "./meadow-wind";

const turn = Math.PI * 2;
const noise = new ImprovedNoise();
const cameraZ = 18;
const cloudApproachSpeed = 0.4; // World units per second toward the viewer.
const farmX = -20,
  farmZ = -57;
export const meadowFlightZ = -27;
const petalPalettes = [
  [0xe9e4cf, 0xe0c172, 0xd7997e],
  [0xeac6b7, 0xcd8897, 0xb1a0c8, 0x9e6e88],
];

const meadowAspect = 16 / 9;
const meadowFov = 43;

export function frameMeadowCamera(
  camera: THREE.PerspectiveCamera,
  aspect: number,
) {
  camera.aspect = aspect;
  // Hold the planted 16:9 horizontal extent on ultrawide screens instead of revealing bare edges.
  camera.zoom = Math.max(1, aspect / meadowAspect);
  // Gently pan left and widen vertical view in portrait so the farmhouse stays framed over near blossoms.
  const portrait = 1 - THREE.MathUtils.smoothstep(aspect, 0.52, 1.25);
  camera.fov = meadowFov + 12 * portrait;
  camera.lookAt(portrait ? -3.8 * portrait : 0, 3.12, -3);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
}

export function createMeadowCamera() {
  const camera = new THREE.PerspectiveCamera(meadowFov, meadowAspect, 0.1, 260);
  camera.position.set(0, 1.05, cameraZ);
  frameMeadowCamera(camera, meadowAspect);
  return camera;
}

function groundHeight(x: number, z: number): number {
  const field = 0.24 * noise.noise(x * 0.046, z * 0.054, 2);
  const rise = THREE.MathUtils.smoothstep(-z, 54, 135);
  return (
    -1.19 +
    field +
    1.02 * Math.exp(-(((x - farmX) / 13) ** 2 + ((z - farmZ) / 10) ** 2)) +
    rise * (0.65 + 0.95 * noise.noise(x * 0.035, z * 0.029, 1)) +
    THREE.MathUtils.smoothstep(-z, 99, 146) *
      (1.62 + 0.44 * Math.sin(x * 0.057))
  );
}

// Keep local pigments on each part when the geometry is merged for instancing.
export function tint(
  geometry: THREE.BufferGeometry,
  pigment: THREE.ColorRepresentation,
  brightness = 1,
): THREE.BufferGeometry {
  const color = new THREE.Color(pigment).multiplyScalar(brightness);
  const colors = new Float32Array(geometry.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function mergeParts(
  parts: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  for (const part of parts) {
    part.deleteAttribute("uv");
    if (!part.index)
      part.setIndex(
        Array.from(
          { length: part.getAttribute("position").count },
          (_, i) => i,
        ),
      );
  }
  return mergeGeometries(parts)!;
}

function oval(
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  color: number,
) {
  const geometry = new THREE.SphereGeometry(1, 9, 5);
  return tint(geometry.scale(rx, ry, rz).translate(x, y, z), color);
}

// A tapered blade with a folded midrib, closed triangular cross section, and root-to-tip shading.
export function blade(
  height: number,
  width: number,
  bend: number,
  color: THREE.ColorRepresentation,
) {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const base = new THREE.Color(color);
  const shaded = new THREE.Color();
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const w = width * [0.3, 1, 0.62, 0.03][i];
    const z = bend * t * t;
    const shade = 0.56 + 0.82 * Math.pow(t, 0.72);
    shaded.copy(base).multiplyScalar(shade);
    positions.push(
      -w,
      t * height,
      z,
      w,
      t * height,
      z,
      0,
      t * height,
      z - w * 0.6,
    );
    for (let v = 0; v < 3; v++) colors.push(shaded.r, shaded.g, shaded.b);
    if (i === 3) break;
    for (let side = 0; side < 3; side++) {
      const a = i * 3 + side,
        b = i * 3 + ((side + 1) % 3);
      indices.push(a, b, a + 3, b, b + 3, a + 3);
    }
  }
  indices.push(2, 1, 0, 9, 10, 11);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function wildflower(daisy: boolean) {
  const head = new THREE.Vector3(
    daisy ? 0.11 : -0.14,
    daisy ? 1.08 : 1.3,
    0.075,
  );
  const tilt = daisy ? 0.8 : 0.91;
  const stem = new THREE.CatmullRomCurve3([
    new THREE.Vector3(),
    new THREE.Vector3(-0.045, head.y * 0.59, 0.04),
    head,
  ]);
  const parts = [
    tint(new THREE.TubeGeometry(stem, 7, 0.01, 5, false), 0x61704c),
  ];
  for (let i = 0; i < 4; i++) {
    const base = stem.getPoint(0.14 + i * 0.145);
    const leaf = blade(
      0.22,
      daisy ? 0.022 : 0.014,
      0.24,
      i % 2 ? 0x788658 : 0x546c47,
    );
    parts.push(leaf.rotateY(i * 2.4).translate(base.x, base.y, base.z));
  }
  const sepal = oval(0, -0.011, 0, 0.057, 0.042, 0.057, 0x748252);
  parts.push(sepal.rotateX(tilt).translate(head.x, head.y, head.z));

  const count = daisy ? 12 : 8;
  const petalStart = parts.length;
  for (let i = 0; i < count; i++) {
    const petal = new THREE.SphereGeometry(1, 8, 5);
    const vertices = petal.getAttribute("position");
    const dyes = new Float32Array(vertices.count * 3);
    const length = (daisy ? 0.225 : 0.273) * (1 + 0.09 * Math.sin(i * 3.8));
    for (let j = 0; j < vertices.count; j++) {
      const x = vertices.getX(j),
        t = vertices.getY(j) * 0.5 + 0.5;
      const width =
        (daisy ? 0.046 : 0.084) * (0.4 + 0.8 * Math.sin(t * Math.PI * 0.65));
      const grain =
        0.45 +
        0.4 * t +
        0.1 * Math.abs(x) -
        0.065 * Math.cos(7 * x) * Math.sin(Math.PI * t);
      const ink = grain * (0.93 + 0.07 * Math.cos(i * 3.2));
      dyes.set([ink, ink, ink * (0.94 + 0.06 * t)], j * 3);
      vertices.setXYZ(
        j,
        x * width + 0.013 * Math.sin(i * 1.7) * t * t,
        -vertices.getZ(j) * 0.008 +
          0.024 * Math.sin(t * Math.PI) +
          0.053 * t * t +
          0.02 * x * x,
        0.028 + length * t,
      );
    }
    petal.computeVertexNormals();
    petal
      .rotateX(Math.sin(i * 4.1) * 0.17)
      .rotateY((turn * i) / count + 0.026 * Math.sin(i));
    petal.setAttribute("color", new THREE.BufferAttribute(dyes, 3));
    parts.push(petal.rotateX(tilt).translate(head.x, head.y, head.z));
  }
  const disk = new THREE.SphereGeometry(1, 14, 7),
    diskPoints = disk.getAttribute("position");
  const pollen = new Float32Array(diskPoints.count * 3);
  const core = new THREE.Color(0x775b32),
    rim = new THREE.Color(0xc29b48),
    florets = new THREE.Color();
  for (let j = 0; j < diskPoints.count; j++) {
    const x = diskPoints.getX(j),
      z = diskPoints.getZ(j);
    florets
      .lerpColors(
        core,
        rim,
        0.12 + 0.76 * Math.hypot(x, z) + 0.1 * Math.cos(15 * x + 23 * z),
      )
      .toArray(pollen, j * 3);
  }
  disk.setAttribute("color", new THREE.BufferAttribute(pollen, 3));
  disk.scale(0.064, 0.043, 0.064).translate(0, 0.021, 0);
  parts.push(disk.rotateX(tilt).translate(head.x, head.y, head.z));
  parts.forEach((part, i) => {
    const mask = new Float32Array(part.getAttribute("position").count);
    if (i >= petalStart && i < petalStart + count) mask.fill(1);
    part.setAttribute("petalTint", new THREE.BufferAttribute(mask, 1));
  });
  const perch = new THREE.Vector3(0, 0.064, 0)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt)
    .add(head);
  return { geometry: mergeParts(parts), perch };
}

function branch(base: THREE.Vector3, tip: THREE.Vector3, radius: number) {
  const axis = tip.clone().sub(base);
  const wood = new THREE.CylinderGeometry(
    radius * 0.44,
    radius,
    axis.length(),
    7,
  );
  wood.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axis.normalize(),
    ),
  );
  const midpoint = base.clone().lerp(tip, 0.5);
  return tint(wood.translate(midpoint.x, midpoint.y, midpoint.z), 0x5b4b39);
}

export function woodlandTree(slender: boolean) {
  const parts = [
    branch(new THREE.Vector3(), new THREE.Vector3(-0.025, 0.73, 0.03), 0.047),
  ];
  const shade = new THREE.Color(slender ? 0x2f433d : 0x203532);
  const leaf = new THREE.Color(slender ? 0x6a7f5e : 0x59734e);
  const color = new THREE.Color();
  function crown(
    center: THREE.Vector3,
    radius: number,
    index: number,
    small = false,
  ) {
    const lobe = new THREE.IcosahedronGeometry(1, small ? 0 : 1);
    const points = lobe.getAttribute("position");
    const colors = new Float32Array(points.count * 3);
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j),
        y = points.getY(j),
        z = points.getZ(j);
      const grain = noise.noise(x * 2.8 + index, y * 2.4, z * 3.0);
      const r = radius * (1 + 0.32 * grain);
      points.setXYZ(
        j,
        center.x + x * r,
        center.y + y * r * (slender ? 1.2 : 0.92),
        center.z + z * r,
      );
      color.lerpColors(
        shade,
        leaf,
        THREE.MathUtils.clamp(
          0.06 + 0.4 * y - 0.19 * x + 0.38 * center.y + 0.55 * grain,
          0,
          1,
        ),
      );
      color.toArray(colors, j * 3);
    }
    lobe.computeVertexNormals();
    lobe.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(lobe);
  }
  for (let i = 0; i < 13; i++) {
    const t = i / 12,
      a = i * 2.39996 + (slender ? 0.7 : 0);
    const spread =
      (slender ? 0.175 : 0.34) *
      (0.56 + 0.44 * Math.sin(Math.PI * (0.15 + 0.74 * t))) *
      (0.88 + 0.12 * Math.sin(i * 3.1));
    const tip = new THREE.Vector3(
      Math.cos(a) * spread - 0.08 * t,
      0.47 + 0.44 * t + 0.055 * Math.sin(2.8 * i),
      Math.sin(a) * spread,
    );
    const fork = new THREE.Vector3(tip.x * 0.4, tip.y - 0.19, tip.z * 0.4);
    parts.push(
      branch(new THREE.Vector3(0, tip.y * 0.5, 0), fork, 0.022),
      branch(fork, tip, 0.012),
    );
    const radius =
      (slender ? 0.145 : 0.208) * (0.88 + 0.14 * Math.cos(i * 2.3));
    crown(tip, radius, i);
    const twigs = tip
      .clone()
      .add(
        new THREE.Vector3(
          Math.cos(a) * radius * 0.66,
          radius * 0.7,
          Math.sin(a) * radius * 0.66,
        ),
      );
    crown(twigs, radius * 0.45, i + 13, true);
    // Small, physically separate leaf sprays break the silhouette and let sky through the crown.
    for (let j = 0; j < 12; j++) {
      const az = j * 2.39996 + i,
        up = (j + 0.5) / 6 - 1,
        ring = Math.sqrt(1 - up * up);
      const spray = new THREE.Vector3(
        ring * Math.cos(az),
        up,
        ring * Math.sin(az),
      )
        .multiplyScalar(radius * 1.03)
        .add(tip);
      crown(
        spray,
        radius * (0.17 + 0.1 * (0.5 + 0.5 * Math.cos(j * 4 + i))),
        i * 12 + j,
        true,
      );
    }
  }
  crown(new THREE.Vector3(-0.07, 0.96, 0.045), slender ? 0.13 : 0.155, 27);
  crown(new THREE.Vector3(-0.09, 1.074, 0.03), 0.082, 28);
  crown(new THREE.Vector3(-0.13, 1.125, 0.02), 0.043, 29, true);
  const tree = mergeParts(parts);
  tree.userData.foliageMass = true;
  return tree;
}

export function farmhouse() {
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  const plaster = 0xe2d9c2,
    shade = 0xa1a69d,
    trim = 0x777b70,
    glass = 0x454f52;
  const parts = [
    box(0, 0.08, 0, 2.69, 0.22, 4.33, 0x929385),
    box(0, 0.81, 0, 2.62, 1.42, 4.24, plaster),
    box(0, 0.83, 2.125, 2.61, 1.37, 0.018, shade),
  ];
  const gable = new THREE.Shape();
  gable.moveTo(-1.31, 1.51);
  gable.lineTo(1.31, 1.51);
  gable.lineTo(0, 2.2);
  gable.closePath();
  parts.push(
    tint(
      new THREE.ExtrudeGeometry(gable, {
        depth: 4.24,
        bevelEnabled: false,
      }).translate(0, 0, -2.12),
      shade,
    ),
  );
  for (const side of [-1, 1]) {
    const roof = new THREE.BoxGeometry(1.72, 0.085, 4.62);
    parts.push(
      tint(
        roof.rotateZ(-side * 0.477).translate(side * 0.754, 1.82, 0),
        side > 0 ? 0xb84737 : 0x87382d,
      ),
    );
    parts.push(box(side * 1.51, 1.425, 0, 0.065, 0.094, 4.6, trim));
    for (const z of [-1.32, 0, 1.32]) {
      parts.push(
        box(side * 1.321, 0.9, z, 0.033, 0.58, 0.45, shade),
        box(side * 1.347, 0.92, z, 0.021, 0.47, 0.34, glass),
        box(side * 1.365, 0.66, z, 0.07, 0.043, 0.49, 0xd3c9ae),
      );
    }
  }
  parts.push(
    box(0, 2.228, 0, 0.092, 0.063, 4.63, 0x9d3f32),
    box(-0.66, 0.91, 2.149, 0.4, 0.47, 0.035, glass),
    box(0.38, 0.61, 2.148, 0.4, 0.94, 0.035, 0x64716c),
    box(0, 1.73, 2.144, 0.16, 0.23, 0.038, 0x566360),
    box(0.28, 2.16, -0.93, 0.19, 0.48, 0.23, 0x857967),
    box(0.28, 2.414, -0.93, 0.24, 0.061, 0.28, 0x61675f),
  );
  return mergeParts(parts);
}

function placement(
  x: number,
  y: number,
  z: number,
  angle: number,
  sx: number,
  sy = sx,
  sz = sx,
) {
  return new THREE.Matrix4()
    .makeRotationY(angle)
    .scale(new THREE.Vector3(sx, sy, sz))
    .setPosition(x, y, z);
}

export function addMeadowLandscape(scene: THREE.Scene) {
  let seed = 35917;
  const random = (min: number, max: number) => {
    seed = (seed * 16807) % 2147483647;
    return min + (max - min) * (seed / 2147483647);
  };
  const material = createModelMaterial();
  const meadowTime = { value: 0 };
  function plant(
    name: string,
    geometry: THREE.BufferGeometry,
    matrices: THREE.Matrix4[],
    inks?: number[],
  ) {
    const group = new THREE.Group();
    group.name = name;
    // A ground-level camera sees only a slice of the meadow. Cull entire patches together.
    const patches = new Map<string, number[]>();
    matrices.forEach((matrix, i) => {
      const key =
        Math.floor(matrix.elements[12] / 16) +
        "," +
        Math.floor(matrix.elements[14] / 16);
      const patch = patches.get(key);
      if (patch) patch.push(i);
      else patches.set(key, [i]);
    });
    const color = new THREE.Color();
    for (const patch of patches.values()) {
      const batch = new THREE.InstancedMesh(geometry, material, patch.length);
      patch.forEach((source, i) => {
        batch.setMatrixAt(i, matrices[source]);
        if (inks) batch.setColorAt(i, color.setHex(inks[source]));
      });
      batch.castShadow = batch.receiveShadow = true;
      group.add(batch);
    }
    scene.add(group);
    return group;
  }

  const ground = new THREE.PlaneGeometry(300, 300, 118, 118).rotateX(
    -Math.PI / 2,
  );
  const points = ground.getAttribute("position");
  const groundColors: number[] = [];
  const turf = new THREE.Color(0x354c39),
    sunlitTurf = new THREE.Color(0x839461);
  const pigment = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    points.setY(i, groundHeight(x, z));
    const patch = THREE.MathUtils.clamp(
      0.44 + 0.68 * noise.noise(x * 0.14, z * 0.14, 1),
      0,
      1,
    );
    // Keep the meadow floor a rich emerald-cyanotype bed so petals and sunlit grass float clearly.
    pigment.lerpColors(turf, sunlitTurf, patch).multiplyScalar(0.64);
    groundColors.push(pigment.r, pigment.g, pigment.b);
  }
  ground.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(groundColors, 3),
  );
  ground.computeVertexNormals();
  ground.userData.terrainBed = true;
  const field = new THREE.Mesh(ground, material);
  field.name = "Meadow terrain";
  field.receiveShadow = true;
  scene.add(field);

  const flowers = [wildflower(true), wildflower(false)];
  const plantings: THREE.Matrix4[][] = [[], []];
  const flowerInks: number[][] = [[], []];
  const candidates: { rest: Vec3; x: number; z: number; flex: number }[] = [];
  function sow(
    kind: number,
    x: number,
    z: number,
    yaw: number,
    width: number,
    height: number,
    ink: number,
    landing: boolean,
  ) {
    const matrix = placement(
      x,
      groundHeight(x, z) - 0.024,
      z,
      yaw,
      width,
      height,
      width,
    );
    plantings[kind].push(matrix);
    flowerInks[kind].push(petalPalettes[kind][ink]);
    if (landing && Math.abs(x) < 26 && Math.abs(z - meadowFlightZ) < 7.8) {
      const tip = flowers[kind].perch;
      candidates.push({
        rest: tip.clone().applyMatrix4(matrix).toArray(),
        x,
        z,
        flex: width * tip.y ** 2,
      });
    }
  }
  // Near corollas punctuate the lower corners and the gaps between the smaller field flowers.
  const foreground = [
    [0, -3.56, 12.3, 0.22, 1.34, 1.22, 0],
    [1, -2.04, 12.16, -0.45, 0.96, 0.78, 0],
    [0, -2.87, 8.86, -0.64, 0.94, 1.04, 0],
    [0, -1.18, 6.75, 0.49, 1.18, 1.37, 0],
    [1, 1.34, 10.3, 0.06, 1.15, 0.97, 0],
    [0, 1.89, 12.93, -0.28, 0.72, 0.83, 1],
    [0, 3.67, 10.65, 0.41, 0.88, 1.09, 0],
    [1, 3.12, 12.88, -0.36, 1.06, 0.91, 2],
    [0, -0.83, 13.4, 1.95, 0.72, 0.76, 1],
    [1, 4.84, 7.1, -1.33, 0.88, 1.04, 3],
    [0, -3.25, 13.37, 0.65, 1.02, 0.84, 0],
    [1, -1.63, 13.14, 0.39, 0.77, 0.82, 1],
    [0, -0.52, 14.22, -0.71, 0.68, 1.01, 0],
    [0, 2.06, 13.57, 1.08, 0.67, 0.88, 2],
  ];
  for (const [kind, x, z, yaw, width, height, ink] of foreground)
    sow(kind, x, z, yaw, width, height, ink, false);
  const inkWeights = [
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 2],
    [0, 0, 0, 1, 1, 2, 2, 3],
  ];
  for (let i = foreground.length; i < 1800;) {
    const near = i < 255,
      middle = i < 860;
    const distance = near
      ? random(3.9, 15)
      : middle
        ? random(14, 40)
        : random(39, 83);
    const centerX = random(-0.94, 0.94) * distance;
    const centerZ = cameraZ - distance;
    const drift = noise.noise(centerX * 0.1, centerZ * 0.115, 4.2);
    const patchSize = Math.min(1800 - i, Math.floor(random(2, 7)));
    for (let j = 0; j < patchSize; j++, i++) {
      const x = centerX + random(-1.3, 1.3),
        z = centerZ + random(-1.1, 1.1);
      const kind = random(0, 1) < 0.65 + 0.24 * drift ? 0 : 1;
      const palette = inkWeights[kind];
      const ink = palette[Math.floor(random(0, palette.length))];
      const width = near ? random(0.32, 0.72) : random(0.39, 0.82);
      let height = near ? random(0.37, 0.8) : random(0.52, 1.02);
      if (z > farmZ) {
        const sightline = Math.abs(
          x / (cameraZ - z) - farmX / (cameraZ - farmZ),
        );
        height *= THREE.MathUtils.lerp(
          0.5,
          1,
          THREE.MathUtils.smoothstep(sightline, 0.025, 0.082),
        );
      }
      sow(kind, x, z, random(0, turn), width, height, ink, i % 2 === 0);
    }
  }
  const flowerBeds = [
    plant(
      "Daisies",
      windblown(flowers[0].geometry, meadowTime),
      plantings[0],
      flowerInks[0],
    ),
    plant(
      "Cosmos",
      windblown(flowers[1].geometry, meadowTime),
      plantings[1],
      flowerInks[1],
    ),
  ];

  const grassDark = new THREE.Color(0x344a37),
    grassSun = new THREE.Color(0x808d59);
  const blades = Array.from({ length: 11 }, (_, i) =>
    blade(
      random(0.43, 1.04),
      random(0.008, 0.019),
      random(0.1, 0.39),
      pigment.lerpColors(grassDark, grassSun, random(0.14, 0.93)),
    )
      .rotateY(i * 2.4)
      .translate(random(-0.08, 0.08), 0, random(-0.08, 0.08)),
  );
  const tufts = Array.from({ length: 4200 }, () => {
    const d = 3.1 + 72 * Math.pow(random(0, 1), 0.79);
    const x = random(-0.74, 0.74) * d,
      z = cameraZ - d;
    return placement(
      x,
      groundHeight(x, z) - 0.026,
      z,
      random(0, turn),
      random(0.54, 1.08),
    );
  });
  const grassGeometry = windblown(mergeParts(blades), meadowTime);
  grassGeometry.userData.grassTuft = true;
  plant("Meadow grasses", grassGeometry, tufts);
  const ear = [blade(1.31, 0.008, 0.11, 0x87865c)];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1,
      y = 0.91 + i * 0.048;
    ear.push(
      blade(0.14, 0.018, 0.051, i % 3 ? 0xa69c72 : 0x858b60)
        .rotateZ(side * 0.44)
        .translate(0, y, 0.11 * (y / 1.31) ** 2),
    );
  }
  plant(
    "Grass seedheads",
    windblown(mergeParts(ear), meadowTime),
    tufts.filter((_, i) => i % 5 === 0),
  );

  const trees: THREE.Matrix4[][] = [[], []];
  function tree(x: number, z: number, h: number, slender: boolean) {
    const width = h * random(0.82, 1.12);
    trees[slender ? 1 : 0].push(
      placement(
        x,
        groundHeight(x, z) - 0.105,
        z,
        random(0, turn),
        width,
        h,
        width,
      ),
    );
  }
  // Tall deciduous crowns at the left give way to separated copses and a low, distant hedgerow.
  tree(-36.1, -40.5, 8.6, false);
  const groves = [
    [-43, -44, 9, 6, 5.8, 8],
    [-32, -47, 6.8, 5.8, 5.6, 8],
    [-25.5, -51, 4.4, 4.2, 4.9, 7],
    [-25, -66, 4, 4, 4.5, 6],
    [-11.4, -65, 5, 3.8, 4.6, 7],
    [2, -85, 8, 4, 3.5, 8],
    [20, -90, 9, 5, 3.1, 7],
    [42, -104, 7, 4, 2.8, 7],
    [69, -91, 9, 5, 3.4, 9],
  ];
  for (const [x, z, w, d, height, count] of groves) {
    for (let i = 0; i < count; i++)
      tree(
        x + random(-w, w),
        z + random(-d, d),
        height * random(0.68, 1.1),
        i % 6 === 1,
      );
  }
  for (let i = 0; i < 135; i++) {
    const x = random(-100, 103),
      z = random(-128, -91);
    tree(x, z, random(1.9, 3.9) + 0.6 * Math.cos(x * 0.17), i % 4 === 1);
  }
  plant("Broadleaf woodland", woodlandTree(false), trees[0]);
  plant("Poplar woodland", woodlandTree(true), trees[1]);

  const shrubs = Array.from({ length: 9 }, (_, i) => {
    const radius = 0.21 + 0.035 * Math.cos(2.5 * i);
    const height = 0.44 + 0.12 * Math.sin(3.5 * i);
    const clump = new THREE.IcosahedronGeometry(1, 1).scale(
      radius,
      height,
      radius,
    );
    return tint(
      clump.translate(
        -0.52 + i * 0.13,
        0.62 * height,
        0.12 * Math.sin(1.9 * i),
      ),
      i % 3 === 0 ? 0x435947 : 0x54694f,
    );
  });
  const hedge = mergeParts(shrubs);
  hedge.userData.foliageMass = true;
  const hedges = Array.from({ length: 165 }, (_, i) => {
    const rear = i >= 85;
    const x = -88 + (rear ? i - 85 : i) * 2.2 + random(-1.1, 1.1);
    const z =
      (rear ? -117 : -80) + 7.5 * Math.sin(x * 0.074) + random(-3.2, 3.2);
    return placement(
      x,
      groundHeight(x, z) - 0.08,
      z,
      random(-0.42, 0.42),
      random(2.2, 5.6),
      random(1.35, 2.75),
      random(2.5, 4.0),
    );
  });
  plant("Distant hedgerows", hedge, hedges);

  const house = new THREE.Mesh(farmhouse(), material);
  house.name = "Farmhouse";
  house.position.set(farmX, groundHeight(farmX, farmZ) - 0.08, farmZ);
  house.rotation.y = -0.78;
  house.scale.setScalar(1.1);
  house.castShadow = house.receiveShadow = true;
  scene.add(house);

  const sky = new PrintedSky(false);
  sky.setIllumination(1.5);
  sky.mesh.name = "Sky dome";
  scene.add(sky.mesh);
  scene.fog = new THREE.FogExp2(0x657b7f, 0.0022);
  // Put the cumulus masses around the open blue centre, with thinner banks down at the horizon.
  const banks = [
    placement(-57, 23, -72, 0.31, 5.6, 3.2, 3.8),
    placement(-54, 32, -65, 0.3, 5.5, 4.1, 4.4),
    placement(-45, 29, -65, -0.24, 3.7, 3.5, 3.4),
    placement(-38, 26, -66, 0.42, 2.2, 1.9, 2.6),
    placement(-32, 25, -67, -0.54, 2.25, 1.05, 1.9),
    placement(-45, 16.8, -77, -0.32, 4.1, 2.6, 2.9),
    placement(-37, 15.5, -72, 0.51, 3.0, 1.7, 2.2),
    placement(-51, 12, -88, 0.33, 5.5, 1.6, 2.8),
    placement(-22, 13, -81, -0.18, 2.3, 0.88, 1.8),
    placement(52, 37, -66, -0.25, 5.6, 6.0, 4.3),
    placement(43, 30, -66, 0.5, 4.5, 4.2, 3.4),
    placement(58, 23, -68, 0.15, 6.4, 4.8, 4.0),
    placement(37, 25, -71, -0.35, 4.8, 4.2, 2.9),
    placement(29, 20.2, -69, 0.31, 3.9, 2.7, 2.8),
    placement(20, 19.1, -73, -0.59, 2.4, 1.8, 2.6),
    placement(35, 13, -74, 0.64, 4.3, 3.9, 3.1),
    placement(39, 9.3, -81, -0.36, 5.9, 3.6, 3.3),
    placement(55, 6.7, -86, 0.28, 5.8, 2.8, 3.0),
    placement(44, 15.1, -73, 0.35, 5.5, 3.0, 3.6),
    placement(60, 10.3, -75, -0.18, 6.8, 3.1, 3.5),
    placement(-45, 7.1, -103, 0.12, 6.6, 1.6, 3.1),
    placement(-23, 6.1, -112, -0.47, 5.2, 1.17, 2.5),
    placement(-8, 5.0, -111, 0.42, 3.8, 0.86, 2.1),
    placement(16, 4.7, -112, -0.23, 3.8, 0.91, 2.4),
    placement(42, 6.1, -105, 0.19, 5.8, 1.25, 2.6),
  ];
  const clouds = new THREE.Group();
  clouds.name = "Cumulus banks";
  const volume = tint(new THREE.SphereGeometry(1, 80, 48), 0xf3f4ec);
  volume.userData.cloudBank = true;
  volume.userData.cloudTime = meadowTime;
  const bankSize = new THREE.Vector3(4.2, 2.2, 1.85);
  const layerSpacing = 128;
  const cloudTracks = [0, layerSpacing].flatMap((offset) =>
    banks.map((matrix) => {
      const bank = new THREE.Mesh(volume, createModelMaterial());
      bank.applyMatrix4(matrix);
      bank.scale.multiply(bankSize);
      bank.position.z -= offset;
      const density = new THREE.Uniform(1);
      bank.material.userData.cloudDensity = density;
      clouds.add(bank);
      return { bank, startDepth: cameraZ - bank.position.z, density };
    }),
  );
  function moveClouds(seconds: number) {
    // A new layer condenses on the horizon while the nearer one thins out overhead.
    const nearBoundary = 16;
    const travel = seconds * cloudApproachSpeed;
    for (const { bank, startDepth, density } of cloudTracks) {
      const depth =
        nearBoundary +
        THREE.MathUtils.euclideanModulo(
          startDepth - nearBoundary - travel,
          2 * layerSpacing,
        );
      bank.position.z = cameraZ - depth;
      density.value =
        THREE.MathUtils.smoothstep(depth, 24, 52) *
        (1 - THREE.MathUtils.smoothstep(depth, 145, 205));
      bank.visible = density.value > 0;
    }
  }
  moveClouds(0);
  scene.add(clouds);
  // A taller flower in the same patch can cover an otherwise valid landing site.
  const ray = new THREE.Raycaster(
    undefined,
    new THREE.Vector3(0, -1, 0),
    0,
    2.025,
  );
  const anchors = candidates.filter(({ rest }) => {
    ray.ray.origin.fromArray(rest).y += 2;
    const [hit] = ray.intersectObjects(flowerBeds);
    return hit && Math.abs(hit.point.y - rest[1]) < 0.015;
  });
  const restingPoints = anchors.map(({ rest }) => [...rest] as Vec3);
  return {
    restingPoints,
    update(seconds: number) {
      meadowTime.value = seconds;
      anchors.forEach(({ rest, x, z, flex }, i) => {
        const offset = meadowBreeze(x, z, seconds) * flex;
        restingPoints[i][0] = rest[0] + offset;
        restingPoints[i][2] = rest[2] + offset * crosswind;
      });
      moveClouds(seconds);
    },
  };
}
