import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import type { Vec3 } from "./butterfly-motion";
import { createCloudGeometry } from "./cloud-volume";

const turn = Math.PI * 2;
const noise = new ImprovedNoise();

function groundHeight(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  const ridge = (distance: number, width: number) =>
    Math.exp(-(((radius - distance) / width) ** 2));
  return (
    -1.55 +
    0.55 * noise.noise(x * 0.085, z * 0.085, 2) +
    2.1 * Math.exp(-(((x - 16) / 15) ** 2 + ((z + 32) / 11) ** 2)) +
    ridge(65, 12) * (3.4 + 2.6 * Math.sin(x * 0.073 + z * 0.046)) +
    ridge(103, 17) * (7 + 4.5 * Math.cos(z * 0.064 - x * 0.058))
  );
}

// Keep local pigments on each part when the geometry is merged for instancing.
function tint(
  geometry: THREE.BufferGeometry,
  gray: number,
): THREE.BufferGeometry {
  const colors = new Float32Array(geometry.getAttribute("position").count * 3);
  geometry.setAttribute(
    "color",
    new THREE.BufferAttribute(colors.fill(gray), 3),
  );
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
  gray: number,
) {
  const geometry = new THREE.SphereGeometry(1, 9, 5);
  return tint(geometry.scale(rx, ry, rz).translate(x, y, z), gray);
}

// A tapered blade with a folded midrib and a closed triangular cross section.
function blade(height: number, width: number, bend: number, gray: number) {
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
  return tint(geometry, gray);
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
  const parts = [tint(new THREE.TubeGeometry(stem, 6, 0.015, 5, false), 0.063)];
  for (let i = 0; i < 4; i++) {
    const base = stem.getPoint(0.18 + i * 0.135);
    const leaf = blade(0.22, 0.038, 0.28, 0.075 + i * 0.014);
    parts.push(leaf.rotateY(i * 2.4).translate(base.x, base.y, base.z));
  }

  const count = daisy ? 13 : 8;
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
        (daisy ? 0.4 : 0.32) + 0.045 * Math.sin(i * 4),
      ),
    );
  }
  const disk = oval(0, 0.022, 0, 0.083, 0.054, 0.083, 0.115);
  parts.push(disk.rotateX(tilt).translate(head.x, head.y, head.z));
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
  return tint(wood.translate(midpoint.x, midpoint.y, midpoint.z), 0.038);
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
        0.034 + t * 0.034 + 0.012 * Math.sin(i),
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
    gray: number,
  ) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), gray);
  const parts = [box(0, 0.61, 0, 2.5, 1.62, 2, 0.27)];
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
      0.27,
    ),
  );
  for (const side of [-1, 1]) {
    const roof = new THREE.BoxGeometry(1.71, 0.14, 2.35);
    parts.push(
      tint(roof.rotateZ(-side * 0.585).translate(side * 0.68, 1.83, 0), 0.052),
    );
    for (const z of [-0.47, 0.47])
      parts.push(box(side * 1.25, 0.83, z, 0.055, 0.39, 0.29, 0.045));
    parts.push(box(side * 0.7, 0.88, 1.01, 0.33, 0.43, 0.05, 0.044));
  }
  parts.push(
    box(0, 0.46, 1.01, 0.34, 0.95, 0.05, 0.055),
    box(0.62, 2.1, -0.39, 0.29, 0.95, 0.32, 0.13),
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

function cloudBank(variant: number) {
  const geometry = createCloudGeometry({
    fullness: 70 + variant * 9,
    billow: 88,
    spread: 24 + variant * 14,
  });
  const points = geometry.getAttribute("position"),
    normals = geometry.getAttribute("normal"),
    colors = geometry.getAttribute("color");
  const puff = (x: number, y: number, z: number) =>
    0.3 * noise.noise(x * 1.55 + variant * 8, y * 1.9, z * 1.6) +
    0.09 * noise.noise(x * 4.5, y * 4.2 + variant, z * 4.3);
  const normal = new THREE.Vector3(),
    slope = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const center = x - [-1.15, 0.5, 1.45][variant];
    const tower = Math.exp(-((center / 1.28) ** 2));
    const lift = 0.68 + tower * 1.12;
    const d = puff(x, y, z);
    normal.fromBufferAttribute(normals, i);
    points.setXYZ(
      i,
      x + normal.x * d,
      (y + 0.74) * lift - 0.74 + normal.y * d,
      z + normal.z * d,
    );
    // Follow the raised crown and its smaller lobes with a continuous surface normal.
    slope
      .set(
        puff(x + 0.03, y, z) - d,
        puff(x, y + 0.03, z) - d,
        puff(x, y, z + 0.03) - d,
      )
      .divideScalar(0.03);
    slope.addScaledVector(normal, -slope.dot(normal));
    normal.sub(slope).normalize();
    normal.y /= lift;
    normal.x += (normal.y * (y + 0.74) * tower * 2.24 * center) / 1.28 ** 2;
    normal.normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    const shade = 0.115 + 0.21 * THREE.MathUtils.smoothstep(y + d, -0.95, 1.1);
    colors.setXYZ(i, shade, shade, shade);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function addMeadowLandscape(scene: THREE.Scene): Vec3[] {
  let seed = 35917;
  const random = (min: number, max: number) => {
    seed = (seed * 16807) % 2147483647;
    return min + (max - min) * (seed / 2147483647);
  };
  const matte = new THREE.MeshLambertMaterial({ vertexColors: true });
  function plant(
    name: string,
    geometry: THREE.BufferGeometry,
    matrices: THREE.Matrix4[],
  ) {
    const group = new THREE.Group();
    group.name = name;
    // A ground-level camera sees only a slice of the meadow. Cull entire patches together.
    const patches = new Map<string, THREE.Matrix4[]>();
    for (const matrix of matrices) {
      const key =
        Math.floor(matrix.elements[12] / 16) +
        "," +
        Math.floor(matrix.elements[14] / 16);
      const patch = patches.get(key);
      if (patch) patch.push(matrix);
      else patches.set(key, [matrix]);
    }
    for (const patch of patches.values()) {
      const batch = new THREE.InstancedMesh(geometry, matte, patch.length);
      patch.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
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
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    points.setY(i, groundHeight(x, z));
    const shade = 0.047 + 0.031 * noise.noise(x * 0.16, z * 0.16, 1);
    groundColors.push(shade, shade, shade);
  }
  ground.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(groundColors, 3),
  );
  ground.computeVertexNormals();
  const field = new THREE.Mesh(ground, matte);
  field.name = "Meadow terrain";
  field.receiveShadow = true;
  scene.add(field);

  const flowers = [wildflower(true), wildflower(false)];
  const plantings: THREE.Matrix4[][] = [[], []];
  const perches: Vec3[] = [];
  for (let patch = 0; patch < 300; patch++) {
    const angle = random(0, turn);
    const radius = Math.sqrt(random(0, 1)) * (patch < 120 ? 23 : 51);
    for (let i = 0; i < 10; i++) {
      const x = Math.sin(angle) * radius + random(-2.6, 2.6);
      const z = Math.cos(angle) * radius + random(-2.6, 2.6);
      const kind = i < 8 ? patch % 2 : 1 - (patch % 2);
      const matrix = placement(
        x,
        groundHeight(x, z) - 0.035,
        z,
        random(0, turn),
        random(0.6, 1.31),
      );
      plantings[kind].push(matrix);
      if (i === 0 && Math.abs(x) < 12 && Math.abs(z) < 10) {
        perches.push(
          flowers[kind].perch.clone().applyMatrix4(matrix).toArray(),
        );
      }
    }
  }
  const flowerBeds = [
    plant("Daisies", flowers[0].geometry, plantings[0]),
    plant("Cosmos", flowers[1].geometry, plantings[1]),
  ];

  const blades = Array.from({ length: 9 }, (_, i) =>
    blade(
      random(0.38, 0.93),
      random(0.018, 0.038),
      random(0.14, 0.43),
      random(0.052, 0.12),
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
  plant("Meadow grasses", mergeParts(blades), tufts);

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

  const houses = [
    [11, -29, 1.43, -0.37],
    [17, -33, 1.24, 0.51],
    [22, -30, 0.96, -0.69],
    [26, -40, 1.08, 0.21],
    [-10, -38, 0.78, -0.25],
    [-14, -42, 0.9, 0.78],
    [34, 8, 1.02, 2.05],
    [-33, 23, 1.14, 2.68],
  ];
  plant(
    "Farmhouses",
    farmhouse(),
    houses.map(([x, z, size, angle]) =>
      placement(x, groundHeight(x, z), z, angle, size),
    ),
  );

  const sky = new THREE.SphereGeometry(190, 48, 28);
  const skyColors: number[] = [];
  for (let i = 0; i < sky.getAttribute("position").count; i++) {
    const altitude = sky.getAttribute("position").getY(i) / 190;
    const shade = 0.019 + 0.135 * Math.exp(-Math.max(0, altitude) * 6);
    skyColors.push(shade, shade, shade);
  }
  sky.setAttribute("color", new THREE.Float32BufferAttribute(skyColors, 3));
  const dome = new THREE.Mesh(
    sky,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  dome.name = "Sky dome";
  scene.add(dome);
  scene.fog = new THREE.FogExp2(0x68717a, 0.01);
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
  for (let i = 0; i < 3; i++) {
    plant(
      "Cumulus bank " + (i + 1),
      cloudBank(i),
      banks.filter((_, j) => j % 3 === i),
    );
  }
  // A taller flower in the same patch can cover an otherwise valid landing site.
  const ray = new THREE.Raycaster(
    undefined,
    new THREE.Vector3(0, -1, 0),
    0,
    2.025,
  );
  return perches.filter((perch) => {
    ray.ray.origin.fromArray(perch).y += 2;
    const [hit] = ray.intersectObjects(flowerBeds);
    return hit && Math.abs(hit.point.y - perch[1]) < 0.015;
  });
}
