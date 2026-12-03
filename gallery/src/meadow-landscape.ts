import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import type { Vec3 } from "./butterfly-motion";
import { createModelMaterial } from "./print-stage";
import { PrintedSky } from "./printed-sky";
import { crosswind, meadowBreeze, windblown } from "./meadow-wind";

const turn = Math.PI * 2;
const noise = new ImprovedNoise();
const farmX = -17,
  farmZ = -48;
export const meadowFlightZ = -18;
const petalPalettes = [
  [0xf4efdf, 0xf6cf59, 0xef9762],
  [0xe6a1b8, 0xd95565, 0xa989de, 0xa64287],
];

function groundHeight(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  const ridge = (distance: number, width: number) =>
    Math.exp(-(((radius - distance) / width) ** 2));
  return (
    -1.55 +
    0.55 * noise.noise(x * 0.085, z * 0.085, 2) +
    2.1 * Math.exp(-(((x - farmX) / 15) ** 2 + ((z - farmZ) / 11) ** 2)) +
    ridge(65, 12) * (3.4 + 2.6 * Math.sin(x * 0.073 + z * 0.046)) +
    ridge(103, 17) * (7 + 4.5 * Math.cos(z * 0.064 - x * 0.058))
  );
}

// Keep local pigments on each part when the geometry is merged for instancing.
function tint(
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

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

// A tapered blade with a folded midrib and a closed triangular cross section.
function blade(
  height: number,
  width: number,
  bend: number,
  color: THREE.ColorRepresentation,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const w = width * [0.28, 1, 0.65, 0.035][i];
    const z = bend * t * t;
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
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return tint(geometry, color);
}

function wildflower(daisy: boolean) {
  const head = new THREE.Vector3(
    daisy ? 0.13 : -0.21,
    daisy ? 1.08 : 1.38,
    0.09,
  );
  const tilt = daisy ? 0.7 : 0.91;
  const stem = new THREE.CatmullRomCurve3([
    new THREE.Vector3(),
    new THREE.Vector3(-0.055, head.y * 0.55, 0.06),
    head,
  ]);
  const parts = [
    tint(new THREE.TubeGeometry(stem, 6, 0.015, 5, false), 0x567642),
  ];
  for (let i = 0; i < 4; i++) {
    const base = stem.getPoint(0.18 + i * 0.135);
    const leaf = blade(0.22, 0.038, 0.28, i % 2 ? 0x668845 : 0x53773e);
    parts.push(leaf.rotateY(i * 2.4).translate(base.x, base.y, base.z));
  }

  const count = daisy ? 13 : 8;
  const petalStart = parts.length;
  for (let i = 0; i < count; i++) {
    // Cup a closed petal around the disk, as in the historical botanical study.
    const petal = new THREE.SphereGeometry(1, 8, 4);
    const vertices = petal.getAttribute("position");
    for (let j = 0; j < vertices.count; j++) {
      const x = vertices.getX(j),
        t = vertices.getY(j) * 0.5 + 0.5;
      vertices.setXYZ(
        j,
        x * (daisy ? 0.055 : 0.119) * (0.48 + 0.52 * t),
        -vertices.getZ(j) * 0.013 + 0.06 * t * t + 0.026 * x * x,
        0.035 + t * (daisy ? 0.235 : 0.306),
      );
    }
    petal.computeVertexNormals();
    petal.rotateX(Math.sin(i * 5) * 0.13).rotateY((turn * i) / count);
    parts.push(
      tint(
        petal.rotateX(tilt).translate(head.x, head.y, head.z),
        0xffffff,
        0.96 + 0.06 * Math.sin(i * 4),
      ),
    );
  }
  const disk = oval(0, 0.022, 0, 0.083, 0.054, 0.083, 0xdda52e);
  parts.push(disk.rotateX(tilt).translate(head.x, head.y, head.z));
  parts.forEach((part, i) => {
    const mask = new Float32Array(part.getAttribute("position").count);
    if (i >= petalStart && i < petalStart + count) mask.fill(1);
    part.setAttribute("petalTint", new THREE.BufferAttribute(mask, 1));
  });
  const perch = new THREE.Vector3(0, 0.076, 0)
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

function woodlandTree(slender: boolean) {
  const parts = [
    branch(new THREE.Vector3(), new THREE.Vector3(0.03, 0.82, 0), 0.049),
  ];
  for (let i = 0; i < 13; i++) {
    const t = i / 13,
      angle = i * 2.4;
    const spread =
      (slender ? 0.16 : 0.35) * Math.sin((t * 0.75 + 0.12) * Math.PI);
    const crown = new THREE.Vector3(
      Math.sin(angle) * spread,
      0.46 + t * 0.55,
      Math.cos(angle) * spread,
    );
    parts.push(branch(new THREE.Vector3(0, crown.y - 0.3, 0), crown, 0.019));
    const lobe = new THREE.IcosahedronGeometry(1, 1);
    const p = lobe.getAttribute("position");
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j);
      const r = 1 + 0.28 * noise.noise(x * 3.1 + i, y * 2.5, z * 3.1);
      p.setXYZ(j, x * r, y * r, z * r);
    }
    lobe.computeVertexNormals();
    const radius = (slender ? 0.15 : 0.24) * (1 - 0.4 * t);
    lobe.scale(radius, radius * (slender ? 1.6 : 0.9), radius);
    parts.push(
      tint(
        lobe.translate(crown.x, crown.y, crown.z),
        slender ? 0x577b4c : 0x405f43,
        0.78 + t * 0.36 + 0.1 * Math.sin(i),
      ),
    );
  }
  return mergeParts(parts);
}

function farmhouse() {
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  const plaster = 0xe7d4a9;
  const parts = [box(0, 0.61, 0, 2.5, 1.62, 2, plaster)];
  const gable = new THREE.Shape();
  gable.moveTo(-1.25, 1.42);
  gable.lineTo(1.25, 1.42);
  gable.lineTo(0, 2.25);
  gable.closePath();
  parts.push(
    tint(
      new THREE.ExtrudeGeometry(gable, {
        depth: 2,
        bevelEnabled: false,
      }).translate(0, 0, -1),
      plaster,
    ),
  );
  for (const side of [-1, 1]) {
    const roof = new THREE.BoxGeometry(1.71, 0.14, 2.35);
    parts.push(
      tint(
        roof.rotateZ(-side * 0.585).translate(side * 0.68, 1.83, 0),
        0x995b40,
      ),
    );
    for (const z of [-0.47, 0.47])
      parts.push(box(side * 1.25, 0.83, z, 0.055, 0.39, 0.29, 0x3d535c));
    parts.push(box(side * 0.7, 0.88, 1.01, 0.33, 0.43, 0.05, 0x3d535c));
  }
  parts.push(
    box(0, 0.46, 1.01, 0.34, 0.95, 0.05, 0x71543d),
    box(0.62, 2.1, -0.39, 0.29, 0.95, 0.32, 0x995f47),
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
  const windTime = { value: 0 };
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
  const turf = new THREE.Color(0x526d3c),
    sunlitTurf = new THREE.Color(0x92a261);
  const pigment = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    points.setY(i, groundHeight(x, z));
    const patch = THREE.MathUtils.clamp(
      0.44 + 0.7 * noise.noise(x * 0.16, z * 0.16, 1),
      0,
      1,
    );
    // Leave a deeper ink bed underneath the fine stems and leaf edges.
    pigment.lerpColors(turf, sunlitTurf, patch).multiplyScalar(0.47);
    groundColors.push(pigment.r, pigment.g, pigment.b);
  }
  ground.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(groundColors, 3),
  );
  ground.computeVertexNormals();
  const field = new THREE.Mesh(ground, material);
  field.name = "Meadow terrain";
  field.receiveShadow = true;
  scene.add(field);

  const flowers = [wildflower(true), wildflower(false)];
  const plantings: THREE.Matrix4[][] = [[], []];
  const flowerInks: number[][] = [[], []];
  const candidates: { rest: Vec3; x: number; z: number; flex: number }[] = [];
  for (let patch = 0; patch < 180; patch++) {
    const angle = random(0, turn);
    const radius = Math.sqrt(random(0, 1)) * (patch < 72 ? 23 : 51);
    for (let i = 0; i < 10; i++) {
      const x = Math.sin(angle) * radius + random(-2.6, 2.6);
      const z = Math.cos(angle) * radius + random(-2.6, 2.6);
      const kind = i < 8 ? patch % 2 : 1 - (patch % 2);
      const yaw = random(0, turn),
        size = random(0.6, 1.31);
      const matrix = placement(x, groundHeight(x, z) - 0.035, z, yaw, size);
      plantings[kind].push(matrix);
      const palette = petalPalettes[kind];
      const ink =
        (Math.floor(patch / 2) + (i % 4 === 0 ? i + 1 : 0)) % palette.length;
      flowerInks[kind].push(palette[ink]);
      if (i % 3 === 0 && Math.abs(x) < 16 && Math.abs(z - meadowFlightZ) < 8) {
        const tip = flowers[kind].perch;
        candidates.push({
          rest: tip.clone().applyMatrix4(matrix).toArray(),
          x,
          z,
          flex: size * tip.y ** 2,
        });
      }
    }
  }
  const flowerBeds = [
    plant(
      "Daisies",
      windblown(flowers[0].geometry, windTime),
      plantings[0],
      flowerInks[0],
    ),
    plant(
      "Cosmos",
      windblown(flowers[1].geometry, windTime),
      plantings[1],
      flowerInks[1],
    ),
  ];

  const blades = Array.from({ length: 9 }, (_, i) =>
    blade(
      random(0.38, 0.93),
      random(0.018, 0.038),
      random(0.14, 0.43),
      pigment.lerpColors(turf, sunlitTurf, random(0.2, 0.95)),
    ).rotateY(i * 2.4),
  );
  const tufts = Array.from({ length: 4200 }, () => {
    const angle = random(0, turn),
      r = 53 * Math.sqrt(random(0, 1));
    const x = Math.sin(angle) * r,
      z = Math.cos(angle) * r;
    return placement(
      x,
      groundHeight(x, z) - 0.03,
      z,
      random(0, turn),
      random(0.65, 1.41),
    );
  });
  plant("Meadow grasses", windblown(mergeParts(blades), windTime), tufts);

  const trees: THREE.Matrix4[][] = [[], []];
  for (let i = 0; i < 410; i++) {
    const angle = random(0, turn),
      r = random(47, 95);
    const x = i < 14 ? random(-29, -17) : Math.sin(angle) * r;
    const z = i < 14 ? random(-31, -21) : Math.cos(angle) * r;
    const h = random(3.7, 8.1);
    trees[i % 2].push(
      placement(
        x,
        groundHeight(x, z) - 0.1,
        z,
        random(0, turn),
        h * random(0.83, 1.17),
        h,
        h,
      ),
    );
  }
  plant("Broadleaf woodland", woodlandTree(false), trees[0]);
  plant("Poplar woodland", woodlandTree(true), trees[1]);

  const house = new THREE.Mesh(farmhouse(), material);
  house.name = "Farmhouse";
  house.position.set(farmX, groundHeight(farmX, farmZ), farmZ);
  house.rotation.y = 0.42;
  house.scale.setScalar(1.2);
  house.castShadow = house.receiveShadow = true;
  scene.add(house);

  const sky = new PrintedSky(false);
  sky.setIllumination(1.5);
  sky.mesh.name = "Sky dome";
  scene.add(sky.mesh);
  scene.fog = new THREE.FogExp2(0x314753, 0.009);
  const banks = [
    placement(-25, 20, -40, 0.83, 4.1, 3.9, 4.2),
    placement(33, 21, -51, -0.81, 6.0, 5.2, 5.0),
    placement(-15, 11, -56, -0.2, 3.9, 3.2, 3.5),
    placement(1, 14.5, -64, 1.26, 1.65, 1.45, 1.4),
    placement(13, 10, -69, 0.33, 3.0, 2.4, 2.8),
  ];
  for (let i = 0; i < 16; i++) {
    const angle = ((i + 0.5) * turn) / 16,
      r = random(63, 96),
      size = random(1.9, 4.7);
    if (Math.cos(angle) < -0.76) continue;
    banks.push(
      placement(
        Math.sin(angle) * r,
        random(11, 24),
        Math.cos(angle) * r,
        random(0, turn),
        size * 1.26,
        size,
        size,
      ),
    );
  }
  const clouds = new THREE.Group();
  clouds.name = "Cumulus banks";
  const cloudMaterial = createModelMaterial();
  const volume = tint(new THREE.SphereGeometry(1, 80, 48), 0xf3f4ec);
  volume.userData.cloudBank = true;
  const bankSize = new THREE.Vector3(4.2, 2.2, 1.85);
  for (const matrix of banks) {
    const bank = new THREE.Mesh(volume, cloudMaterial);
    bank.applyMatrix4(matrix.scale(bankSize));
    clouds.add(bank);
  }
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
      windTime.value = seconds;
      anchors.forEach(({ rest, x, z, flex }, i) => {
        const offset = meadowBreeze(x, z, seconds) * flex;
        restingPoints[i][0] = rest[0] + offset;
        restingPoints[i][2] = rest[2] + offset * crosswind;
      });
      // Advect the modeled banks around the horizon without a visible reset.
      clouds.rotation.y = -((seconds * 0.0045) % turn);
    },
  };
}
