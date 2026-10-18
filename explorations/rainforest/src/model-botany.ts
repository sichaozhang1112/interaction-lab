import * as THREE from "three";

const V = (x: number, y: number, z = 0): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);
let seed = 3861;
export function random(a: number, b: number): number {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
}
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string, vertices = false): THREE.MeshStandardMaterial {
  const key = color + vertices;
  if (!materials.has(key))
    materials.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 1,
        metalness: 0,
        emissive: color,
        emissiveIntensity: 0.12,
        side: THREE.DoubleSide,
        vertexColors: vertices,
      }),
    );
  return materials.get(key)!;
}
const sphere = new THREE.SphereGeometry(1, 16, 12);
const source = new THREE.Group();
function mesh(
  g: THREE.BufferGeometry,
  m: THREE.Material,
  parent: THREE.Object3D,
): THREE.Mesh {
  const object = new THREE.Mesh(g, m);
  parent.add(object);
  return object;
}
function ball(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  scale: THREE.Vector3,
  color: string,
): void {
  const object = mesh(sphere, material(color), parent);
  object.position.copy(p);
  object.scale.copy(scale);
}
function stem(
  parent: THREE.Object3D,
  points: THREE.Vector3[],
  radius: number,
  color: string,
  taper = 0.96,
): void {
  const path = new THREE.CatmullRomCurve3(points);
  const segments = radius > 0.1 ? 44 : 16;
  const radial = radius > 0.1 ? 12 : 5;
  const geo = new THREE.TubeGeometry(path, segments, radius, radial, false);
  const positions = geo.attributes.position;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      center = path.getPointAt(t);
    for (let j = 0; j <= radial; j++) {
      const index = i * (radial + 1) + j;
      const p = V(
        positions.getX(index),
        positions.getY(index),
        positions.getZ(index),
      );
      p.sub(center)
        .multiplyScalar(1 - taper * t)
        .add(center);
      positions.setXYZ(index, p.x, p.y, p.z);
    }
  }
  geo.computeVertexNormals();
  mesh(geo, material(color), parent);
}

type LeafKind = "oval" | "heart" | "split" | "ribbon" | "pink" | "cream";
const leafCache = new Map<string, THREE.BufferGeometry>();
/** Closed curved blades, including actual open fenestrations in the split leaves.
 * Pigment is stored as vertex color; there are no image maps, cards or shaders. */
function leafGeometry(kind: LeafKind, detailed = true): THREE.BufferGeometry {
  const key = kind + detailed;
  if (leafCache.has(key)) return leafCache.get(key)!;
  const pigment = kind === "pink" || kind === "cream";
  const rows = !detailed ? 10 : pigment ? 64 : kind === "split" ? 72 : 32,
    columns = !detailed ? 6 : pigment ? 40 : kind === "split" ? 36 : 16;
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const cells = new Set<string>();
  const heart = ["heart", "pink", "cream"].includes(kind);
  const tint =
    kind === "pink" ? new THREE.Color("#ef869e") : new THREE.Color("#e8d68c");
  const base = new THREE.Color("#13755d");
  const count = (rows + 1) * (columns + 1);
  for (let layer = 0; layer < 2; layer++) {
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      for (let c = 0; c <= columns; c++) {
        const u = (c / columns) * 2 - 1;
        let width = Math.pow(Math.sin(Math.PI * t), heart ? 0.46 : 0.72) * 0.5;
        if (heart) width *= 1.42 - t * 0.82;
        if (kind === "split")
          width *=
            1 - Math.pow(Math.abs(Math.sin(t ** 0.9 * Math.PI * 6)), 16) * 0.8;
        const x = u * width;
        const y = t + (heart ? 0.19 * Math.abs(u) * Math.exp(-t * 7) : 0);
        const z =
          0.1 * Math.sin(t * Math.PI) -
          0.085 * u * u * Math.sin(t * Math.PI) -
          0.085 * t * t +
          0.016 * Math.sin(t * 19 + u * 4) * u * u +
          (layer ? -0.009 : 0);
        points.push(x, y, z);
        const color = new THREE.Color("#ffffff");
        if (kind === "pink" || kind === "cream") {
          // Broad branching pigments are geometric vertex colors, not image textures.
          let distance = Math.abs(u) * 0.3;
          for (let branch = 0; branch < 5; branch++) {
            const level = 0.13 + branch * 0.145;
            const curve = level + Math.abs(u) * (0.17 + level * 0.12);
            distance = Math.min(
              distance,
              Math.abs(t - curve) / (1.3 - Math.abs(u)),
            );
          }
          const threshold = kind === "pink" ? 0.027 : 0.065;
          const blend = Math.max(
            0.03,
            Math.min(0.94, 1 - distance / threshold),
          );
          color.copy(base).lerp(tint, blend);
        } else {
          const tone = 0.83 + 0.17 * t - 0.04 * Math.abs(u);
          color.setRGB(tone, tone, tone);
        }
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  const hole = (r: number, c: number): boolean => {
    if (kind !== "split") return false;
    const t = (r + 0.5) / rows,
      u = ((c + 0.5) / columns) * 2 - 1;
    return [0.28, 0.46, 0.64].some(
      (center) =>
        ((t - center) / 0.048) ** 2 + ((Math.abs(u) - 0.44) / 0.17) ** 2 < 1,
    );
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++)
      if (!hole(r, c)) {
        cells.add(`${r},${c}`);
        const a = r * (columns + 1) + c,
          b = a + 1,
          d = a + columns + 1,
          e = d + 1;
        indices.push(
          a,
          b,
          d,
          b,
          e,
          d,
          a + count,
          d + count,
          b + count,
          b + count,
          d + count,
          e + count,
        );
      }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++)
      if (cells.has(`${r},${c}`)) {
        const a = r * (columns + 1) + c,
          b = a + 1,
          d = a + columns + 1,
          e = d + 1;
        for (const [neighbor, i, j] of [
          [`${r - 1},${c}`, a, b],
          [`${r + 1},${c}`, e, d],
          [`${r},${c - 1}`, d, a],
          [`${r},${c + 1}`, b, e],
        ] as [string, number, number][]) {
          if (!cells.has(neighbor))
            indices.push(i, j, j + count, i, j + count, i + count);
        }
      }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  leafCache.set(key, geo);
  return geo;
}
const veinGeo = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(
    Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return V(0, t, 0.1 * Math.sin(t * Math.PI) - 0.085 * t * t + 0.012);
    }),
  ),
  24,
  0.004,
  4,
  false,
);
const veinBranches = new THREE.Group();
for (let j = 1; j <= 7; j++)
  for (const side of [-1, 1]) {
    const t0 = j * 0.1;
    const points = Array.from({ length: 9 }, (_, i) => {
      const u = ((side * i) / 9) * 0.86,
        t = t0 + Math.abs(u) * 0.13;
      const width = Math.pow(Math.sin(Math.PI * t), 0.8) * 0.5;
      const z =
        0.1 * Math.sin(t * Math.PI) -
        0.085 * u * u * Math.sin(t * Math.PI) -
        0.085 * t * t +
        0.016 * Math.sin(t * 19 + u * 4) * u * u +
        0.015;
      return V(u * width, t, z);
    });
    const g = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      8,
      0.002,
      3,
      false,
    );
    mesh(g, material("#5aa477"), veinBranches);
  }
function leaf(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  length: number,
  width: number,
  angle: number,
  color: string,
  kind: LeafKind = "oval",
  detailed = true,
): void {
  const group = new THREE.Group();
  group.position.copy(p);
  group.rotation.set(random(-0.14, 0.18), random(-0.3, 0.3), angle);
  group.scale.set(width, length, length);
  group.name = `${kind}-solid-leaf`;
  parent.add(group);
  mesh(
    leafGeometry(kind, detailed),
    material(kind === "pink" || kind === "cream" ? "#ffffff" : color, true),
    group,
  );
  if (detailed) {
    mesh(veinGeo, material(kind === "pink" ? "#e993a6" : "#78a35e"), group);
    if (kind === "oval" && length > 2.5) group.add(veinBranches.clone(true));
  }
}
const petalCache = new Map<string, THREE.BufferGeometry>();
function petalGeometry(narrow = false): THREE.BufferGeometry {
  const key = String(narrow);
  if (petalCache.has(key)) return petalCache.get(key)!;
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = (p.getY(i) + 1) * 0.5,
      z = p.getZ(i);
    p.setXYZ(
      i,
      x * (narrow ? 0.23 : 0.5) * (0.55 + y * 0.45),
      y,
      z * 0.012 + 0.12 * y * y + 0.045 * Math.sin(Math.atan2(z, x) * 7) * y * y,
    );
  }
  const pigment: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      x = p.getX(i);
    const t = Math.min(1, Math.max(0, y));
    const throat = 0.36 + 0.64 * Math.sqrt(t);
    const ridge = 0.035 * Math.cos(Math.atan2(x, y + 0.05) * 32);
    pigment.push(throat + ridge, throat * (0.82 + t * 0.18), throat);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(pigment, 3));
  geo.computeVertexNormals();
  petalCache.set(key, geo);
  return geo;
}
function flower(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  size: number,
  color: string,
  kind: "hibiscus" | "orchid" | "star" = "orchid",
): void {
  const group = new THREE.Group();
  group.name = kind;
  group.position.copy(p);
  group.scale.setScalar(size);
  group.rotation.set(random(-0.32, 0.25), random(-0.45, 0.45), random(-3, 3));
  parent.add(group);
  const count = kind === "star" ? 6 : 5;
  for (let j = 0; j < count; j++) {
    const petal = mesh(
      petalGeometry(kind === "star"),
      material(color, true),
      group,
    );
    petal.rotation.z = (j / count) * Math.PI * 2;
    if (kind === "orchid") {
      petal.scale.set(j < 2 ? 1.1 : 0.75, j < 2 ? 1 : 0.8, 1);
      petal.rotation.z = (j / count) * Math.PI * 2 + 0.4;
    }
    if (kind === "hibiscus") petal.scale.set(1.22, 1.1, 1.3);
  }
  ball(group, V(0, 0, 0.09), V(0.13, 0.13, 0.1), "#f5be40");
  if (kind === "orchid") {
    const lip = mesh(petalGeometry(false), material("#fdd18a", true), group);
    lip.rotation.z = Math.PI;
    lip.scale.set(0.47, 0.43, 0.6);
    lip.position.z = 0.16;
    ball(group, V(0, -0.08, 0.24), V(0.07, 0.05, 0.06), "#c94266");
  }
  if (kind === "hibiscus") {
    stem(
      group,
      [V(0, 0, 0.08), V(0.04, 0.07, 0.35), V(0.05, 0.28, 0.55)],
      0.025,
      "#f6ce5d",
      0.25,
    );
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2;
      ball(
        group,
        V(0.05 + Math.cos(a) * 0.08, 0.23 + Math.sin(a) * 0.1, 0.48),
        V(0.035, 0.035, 0.035),
        "#f5d774",
      );
    }
  }
}
function fern(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  length: number,
  angle: number,
  color: string,
): void {
  const group = new THREE.Group();
  parent.add(group);
  group.name = "curved-fern-frond";
  group.position.copy(p);
  group.rotation.z = angle;
  const path = new THREE.CatmullRomCurve3([
    V(0, 0),
    V(length * 0.07, length * 0.52, 0.06),
    V(length * 0.28, length * 0.9, -0.1),
    V(length * 0.44, length, -0.18),
  ]);
  stem(group, path.getPoints(18), 0.012, "#9ebd52", 0.97);
  for (let j = 1; j < 24; j++) {
    const t = j / 24;
    const center = path.getPoint(t);
    const w = Math.sin(Math.PI * t ** 0.8) * length * 0.23;
    for (const side of [-1, 1]) {
      const blade = mesh(
        leafGeometry("ribbon", false),
        material(color, true),
        group,
      );
      blade.position.copy(center);
      blade.rotation.z = -side * (1.26 - t * 0.45) - t * 0.25;
      blade.rotation.y = side * 0.12;
      blade.scale.set(w * (0.11 + t * 0.035), w, w * 0.5);
    }
  }
}
function cordyline(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  size: number,
): void {
  const group = new THREE.Group();
  parent.add(group);
  group.position.copy(p);
  group.name = "burgundy-cordyline";
  for (let j = 0; j < 13; j++)
    leaf(
      group,
      V(random(-0.1, 0.1), 0, random(0, 0.3)),
      random(2.1, 3.4) * size,
      random(0.28, 0.53) * size,
      random(-1.15, 1.15),
      ["#752943", "#a53763", "#d4527d", "#4f294e"][j % 4],
      "ribbon",
    );
}
function heliconia(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  size: number,
): void {
  const group = new THREE.Group();
  parent.add(group);
  group.name = "heliconia";
  group.position.copy(p);
  group.scale.setScalar(size);
  stem(group, [V(0, 0), V(0.1, 1.8), V(-0.1, 3.4)], 0.028, "#8da843", 0.25);
  for (let j = 0; j < 6; j++) {
    const side = j % 2 ? 1 : -1;
    leaf(
      group,
      V(0, j * 0.45 + 0.75, 0.07),
      0.88 - j * 0.07,
      0.38,
      -side * 0.9,
      j % 2 ? "#ed514c" : "#fa803c",
      "ribbon",
      false,
    );
    leaf(
      group,
      V(0, j * 0.45 + 0.78, 0.08),
      0.9 - j * 0.07,
      0.09,
      -side * 0.88,
      "#f3c74e",
      "ribbon",
      false,
    );
  }
  leaf(group, V(0, 0.4, -0.1), 2.7, 0.85, -0.55, "#359044");
  leaf(group, V(0, 0.1, -0.1), 2.2, 0.85, 0.9, "#549e49");
}
function flowerCascade(
  parent: THREE.Object3D,
  p: THREE.Vector3,
  length: number,
  color: string,
): void {
  const group = new THREE.Group();
  parent.add(group);
  group.position.copy(p);
  group.name = "hanging-orchid-spray";
  stem(
    group,
    [V(0, 0), V(0.3, -length * 0.4), V(0.1, -length)],
    0.025,
    "#6e9950",
    0.7,
  );
  for (let j = 0; j < 10; j++) {
    const t = j / 10,
      x = 0.22 * Math.sin(t * 4) + (j % 2 ? 0.22 : -0.22);
    flower(
      group,
      V(x, -t * length, random(0.03, 0.23)),
      random(0.3, 0.46) * (1 - t * 0.4),
      color,
    );
    if (j % 3 === 0)
      leaf(
        group,
        V(0.2, -t * length, -0.1),
        0.55,
        0.28,
        j % 2 ? 1.8 : -1.8,
        "#38883d",
      );
  }
}

function paleTree(
  points: THREE.Vector3[],
  radius: number,
  color: string,
  parent: THREE.Object3D = source,
): void {
  stem(
    parent,
    points,
    radius,
    color,
    points[points.length - 1].y > 11 ? 0.35 : 0.97,
  );
  const trunk = parent.children[parent.children.length - 1] as THREE.Mesh;
  const geometry = trunk.geometry,
    positions = geometry.attributes.position;
  const palette = ["#9d78b6", "#bda0c8", "#f0c99c", "#d49cad", "#f8d8a0"].map(
    (c) => new THREE.Color(c),
  );
  const colors: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const ring = Math.floor(i / 13) / 44,
      angle = ((i % 13) / 12) * Math.PI * 2;
    const wave =
      (Math.sin(angle * 3 + Math.sin(ring * 17) * 0.8) +
        Math.sin(angle * 6 - ring * 11) * 0.3 +
        1.3) /
      2.6;
    const f = Math.min(3.99, wave * 4),
      index = Math.floor(f);
    const tint = palette[index].clone().lerp(palette[index + 1], f - index);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  trunk.material = material("#ffffff", true);
  trunk.name = "pastel-buttress-trunk";
}
function buildForeground(): void {
  paleTree(
    [
      V(-8.6, -12, -0.3),
      V(-8.9, -6, -0.5),
      V(-7.7, -0.7, -0.6),
      V(-8.4, 5.2, -1),
      V(-6.2, 15, -1.2),
    ],
    1.28,
    "#c8a9c7",
  );
  paleTree(
    [
      V(9.1, -12, -0.4),
      V(8.2, -5.5, -0.5),
      V(8.8, -0.5, -0.8),
      V(10.2, 6, -1),
      V(9.5, 13, -1.5),
    ],
    0.94,
    "#c8a9c7",
  );
  paleTree(
    [V(-8.6, 0, -0.5), V(-10.8, 4, 0), V(-11.8, 10, -0.5)],
    0.62,
    "#c8a9c7",
  );
  paleTree(
    [
      V(-8.3, 2.2, -0.5),
      V(-6.9, 5.5, 0.5),
      V(-5.1, 7.25, 1.5),
      V(-3.9, 7.7, 1.5),
      V(-1.8, 8.4, 1),
      V(1.0, 8.1, 0.8),
    ],
    0.48,
    "#c8a9c7",
  );
  paleTree(
    [V(8.6, -3, -0.5), V(8.1, 2.3, 0.5), V(9.2, 7.2, 0.2), V(8.5, 13, -0.4)],
    0.52,
    "#c8a9c7",
  );
  paleTree(
    [V(9.1, 0, -0.5), V(11.2, 4, -0.7), V(12.9, 9.5, -0.8)],
    0.45,
    "#c8a9c7",
  );
  paleTree(
    [
      V(-8.6, -4, -0.3),
      V(-7.6, -1, 0.4),
      V(-5.1, 0.05, 1.7),
      V(-4.2, 1.0, 1.7),
    ],
    0.3,
    "#c8a9c7",
  );
  paleTree(
    [V(10, 3.5, -0.3), V(8.5, 1, 0.6), V(5.95, -0.05, 1.8), V(4.4, 0.8, 1.8)],
    0.3,
    "#c8a9c7",
  );
  paleTree(
    [V(9.2, 7.2, 0.2), V(7.8, 6.2, 1), V(6.25, 5.25, 1.6)],
    0.3,
    "#c8a9c7",
  );
  // Asymmetric masses, with an open center and plants that overlap in Z.
  const greens = [
    "#167e60",
    "#329852",
    "#72ae4a",
    "#a1c348",
    "#145953",
    "#287e70",
  ];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 112; j++) {
      const y = random(-9, 11),
        x = side * random(8.0, 14.7),
        z = random(-1.2, 1.2);
      leaf(
        source,
        V(x, y, z),
        random(1.3, 3.1),
        random(0.75, 1.65),
        random(-1.4, 1.4),
        greens[j % greens.length],
        j % 6 === 0 ? "heart" : "oval",
      );
    }
    for (let j = 0; j < 10; j++)
      fern(
        source,
        V(side * random(7.6, 12.5), random(-8, 7), random(0, 1.6)),
        random(1.6, 3.4),
        side * random(-1, 0.7),
        j % 2 ? "#a3be46" : "#79a84b",
      );
    // Flowering vines hang in irregular lengths instead of an evenly spaced border.
    for (const [x, y, z, length, color] of (side < 0
      ? [
          [-12, 10, 2, 3.4, "#ef9f57"],
          [-9.5, 8.7, 2.1, 3.2, "#a67bc9"],
          [-11, 2.5, 2.1, 3.5, "#ee9170"],
          [-8.1, 3.5, 1.6, 2.7, "#e98fbd"],
          [-12, -3.5, 2.2, 2.7, "#a978d0"],
        ]
      : [
          [11.7, 10, 2.1, 4.5, "#b57ed3"],
          [9.5, 8.2, 2, 3, "#f4a451"],
          [12.2, 2.6, 2.3, 4, "#ec939e"],
          [8.7, -0.8, 2.3, 3.2, "#ef9e56"],
          [11, -4.8, 2.6, 3.2, "#a77ccc"],
        ]) as [number, number, number, number, string][])
      flowerCascade(source, V(x, y, z), length, color);
  }
  for (const [x, y, z, l, w, a, kind] of [
    [-11, -9, 3, 3.6, 2.8, -0.5, "pink"],
    [-12, -3, 2.1, 2.4, 1.9, -0.5, "pink"],
    [-9.5, -5, 2.3, 3, 2, -0.15, "cream"],
    [-5.4, -9.8, 2.6, 4.5, 3.8, 0.45, "split"],
    [-7.2, -6.8, 2, 3.4, 2.7, 0.6, "split"],
    [-13.7, 1, 2.4, 3.6, 1.6, -0.1, "cream"],
    [11.8, -9, 3, 3.4, 2.8, 0.4, "pink"],
    [12.8, -4, 2.8, 2.7, 2, 0.35, "pink"],
    [8.6, -7.5, 2.7, 3.1, 2.2, -0.4, "cream"],
    [5.2, -10, 2.5, 4.2, 3.9, -0.55, "split"],
    [13.5, 3, 1.8, 2.6, 1.8, 0.3, "cream"],
    [-12, 6, 1.8, 3, 1.6, 0.2, "heart"],
  ] as [number, number, number, number, number, number, LeafKind][])
    leaf(source, V(x, y, z), l, w, a, "#137766", kind);
  cordyline(source, V(-8.5, -8.7, 2.5), 1.1);
  cordyline(source, V(8, -6, 2.2), 0.95);
  cordyline(source, V(12, 1.2, 1.8), 0.8);
  heliconia(source, V(-11.8, -0.8, 2.4), 1.3);
  heliconia(source, V(10.8, -7, 2.8), 1.15);
  heliconia(source, V(-8.7, -9.2, 2.7), 0.8);
  // Large accent blooms are deliberately sparse among the smaller sprays.
  for (const [x, y, z, size, c] of [
    [-12.0, -6.2, 3.3, 1.15, "#ed6655"],
    [12.2, 5.1, 2.8, 0.62, "#d84067"],
    [-9.8, -2.2, 3.2, 1.05, "#ffa969"],
    [9.8, -5.9, 3.6, 0.9, "#ec7648"],
    [13, -7, 3, 0.7, "#f09f82"],
  ] as [number, number, number, number, string][])
    flower(source, V(x, y, z), size, c, "hibiscus");
  for (let j = 0; j < 58; j++) {
    const x = random(-13, 13),
      y = random(-10.7, -8.8),
      z = random(1, 3);
    leaf(
      source,
      V(x, y, z),
      random(1.5, 3.4),
      random(0.6, 1.3),
      random(-1.4, 1.4),
      greens[j % 6],
      j % 4 === 0 ? "cream" : "oval",
    );
    if (j % 3 === 0)
      fern(
        source,
        V(x, y, z + 0.2),
        random(2, 4),
        random(-0.8, 0.8),
        "#a7bc4e",
      );
    if (j % 4 === 0)
      flowerCascade(
        source,
        V(x, y + 1.7, z + 0.4),
        1.2,
        ["#ed9373", "#ac83c6", "#e8a85c"][j % 3],
      );
  }
  // The dominant bottom leaves and lime fronds follow the approved silhouette.
  for (const [x, y, z, l, w, a, kind] of [
    [-4.8, -10.8, 3.4, 7.3, 5.4, 0.4, "split"],
    [-3.4, -10.9, 3.5, 5.3, 4.2, 1.0, "split"],
    [4.6, -11, 3.3, 6.6, 5.1, -0.5, "split"],
    [6.3, -10, 3.6, 5.7, 3.1, -0.35, "cream"],
    [-10.3, -9.4, 3.5, 4.6, 3.5, -0.25, "pink"],
    [11.3, -8.5, 3.6, 4.6, 3.5, 0.3, "pink"],
    [-11.7, -1.8, 2.8, 3.5, 2.5, -0.3, "pink"],
    [-8.9, -4.5, 3.0, 4.5, 2.6, 0.3, "cream"],
    [9.5, -7.9, 3.2, 3.7, 2.3, 0.5, "cream"],
    [-1.2, -11, 3.7, 4.7, 2.0, -0.3, "oval"],
  ] as [number, number, number, number, number, number, LeafKind][])
    leaf(source, V(x, y, z), l, w, a, "#087c70", kind);
  leaf(source, V(-3.6, -10.3, 3.6), 6.8, 5.6, 0.75, "#076d65", "split");
  leaf(source, V(4.0, -10.7, 3.4), 6.2, 4.6, -0.2, "#23876c", "split");
  leaf(source, V(-1.9, -9.4, 3.1), 4.2, 2.1, 0.22, "#358b50", "oval");
  for (const [x, y, z, l, a] of [
    [-3.9, -6, 2, 5.0, 0.45],
    [-6, -5.8, 1.9, 5.2, -0.35],
    [-0.8, -8, 2.4, 5.2, 0.25],
    [2.5, -8, 2.3, 5.0, -0.55],
    [6.8, -4.6, 1.8, 4.3, -0.4],
  ])
    fern(source, V(x, y, z), l, a, "#bdd448");
  cordyline(source, V(-8, -7, 3), 1.35);
  cordyline(source, V(7, -3.3, 2.6), 1.12);
  // Deliberate asymmetric flower masses, not repeated isolated decorations.
  for (const [x, y, z, c] of [
    [-7, -4.3, 3.8, "#ffa74d"],
    [-10, 1.8, 3.1, "#f8925a"],
    [10.2, -3.1, 3.3, "#a07dde"],
    [-12.5, -2.2, 3.1, "#aa85d8"],
    [12.4, 7.8, 2.8, "#fbae55"],
  ] as [number, number, number, string][]) {
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        r = Math.sqrt(j) * 0.42;
      flower(
        source,
        V(x + Math.cos(a) * r, y + Math.sin(a) * r, z + random(0, 0.4)),
        random(0.38, 0.65),
        c,
        "orchid",
      );
    }
  }
  flowerCascade(source, V(-7.6, 9, 3), 4.3, "#b286dc");
  flowerCascade(source, V(9.3, 8, 3), 5.1, "#ffad51");
  flowerCascade(source, V(-9.1, 2.2, 3), 3.5, "#f79372");
  for (const [x, y, z, length] of [
    [-2.0, 8.3, 1.4, 3.0],
    [-5.8, 7.4, 1.7, 2.1],
    [-9.2, 6.0, 2.1, 3.0],
    [8.6, 9.5, 1.7, 3.7],
    [10.1, 3.3, 2.0, 2.6],
  ]) {
    const path = new THREE.CatmullRomCurve3([
      V(x, y, z),
      V(x + 0.8, y - length * 0.5, z + 0.15),
      V(x + 1.2, y - length, z + 0.3),
    ]);
    stem(source, path.getPoints(8), 0.028, "#537d46");
    for (let j = 0; j < 9; j++) {
      const point = path.getPoint(j / 9);
      leaf(
        source,
        point,
        random(0.55, 0.85),
        random(0.27, 0.4),
        j % 2 ? -1.5 : 1.9,
        j % 3 ? "#287647" : "#639c47",
      );
    }
  }
  // Larger orchid faces and tiny five-petal flowers punctuate the leafy walls.
  for (const [x, y, z, color] of [
    [-12.5, 8.1, 3.0, "#af80d2"],
    [11.7, 0.8, 3.2, "#b08ad7"],
    [12.7, -1.0, 3.3, "#9972c7"],
    [-10.8, -6.5, 3.5, "#f38d52"],
  ] as [number, number, number, string][]) {
    flower(source, V(x, y, z), 0.83, color, "orchid");
    flower(source, V(x + 0.7, y - 0.9, z + 0.1), 0.65, color, "orchid");
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const x = side * random(9, 13.5),
        y = random(-9, 9),
        z = random(2.8, 3.6);
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4;
        flower(
          source,
          V(x + Math.cos(a) * 0.55, y + Math.sin(a) * 0.65, z),
          random(0.18, 0.29),
          ["#f58d70", "#ffad64", "#e6688a"][j % 3],
          "star",
        );
      }
    }
  }
  // Small leaves along the actual supporting branches.
  for (const side of [-1, 1])
    for (let j = 0; j < 6; j++)
      leaf(
        source,
        V(side * (5.4 + j * 0.45), 6.6 + j * 0.3, 1.4),
        random(0.55, 1),
        0.4,
        side * random(0.4, 1.8),
        "#3e894c",
      );
}
/** A solid, shallow umbrella canopy: lobed outline, modeled thickness and
 * curved surface. The broad crown reads as a botanical mass at a distance. */
function canopyGeometry(variant: number): THREE.BufferGeometry {
  const rings = 9,
    sides = 100;
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const stride = (rings + 1) * (sides + 1);
  for (let back = 0; back < 2; back++) {
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const edge =
          1 +
          0.1 * Math.sin(a * 7 + variant) +
          0.045 * Math.sin(a * 17 + variant * 2) +
          0.025 * Math.sin(a * 29);
        const x = Math.cos(a) * t * edge;
        const y = Math.sin(a) * t * edge * 0.48;
        const z = (back ? -1 : 1) * (0.025 + 0.24 * Math.sqrt(1 - t * t));
        positions.push(x, y, z);
        const light = 0.78 + y * 0.2 + 0.1 * Math.cos(a + variant) * t;
        colors.push(light, light, light);
      }
    }
    for (let r = 0; r < rings; r++)
      for (let j = 0; j < sides; j++) {
        const a = back * stride + r * (sides + 1) + j,
          b = a + 1,
          c = a + sides + 1,
          d = c + 1;
        if (back) indices.push(a, b, c, b, d, c);
        else indices.push(a, c, b, b, c, d);
      }
  }
  for (let j = 0; j < sides; j++) {
    const a = rings * (sides + 1) + j,
      b = a + 1;
    indices.push(a, a + stride, b, b, a + stride, b + stride);
  }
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
const crowns = Array.from({ length: 5 }, (_, i) => canopyGeometry(i));
function canopy(
  p: THREE.Vector3,
  width: number,
  color: string,
  variant: number,
): void {
  const object = mesh(
    crowns[variant % crowns.length],
    material(color, true),
    source,
  );
  object.position.copy(p);
  object.scale.set(width, width * random(0.85, 1.25), width * 0.8);
  object.rotation.z = random(-0.2, 0.2);
}
function buildForest(): void {
  // Positions are composed in the reference's picture plane, then expanded
  // into real depth. This preserves scale while separating forest layers.
  function at(x: number, y: number, z: number): THREE.Vector3 {
    const perspective = (28 - z) / 28;
    return V(x * perspective, y * perspective, z);
  }
  // Continuous modeled terrain closes the space below the canopy. Layered
  // ellipsoids remain volumetric; no forest image or camera-facing card is used.
  for (const [x, y, z, width, height, color] of [
    [-15, -11, -96, 25, 17, "#8ab985"],
    [0, -13, -100, 24, 19, "#80b585"],
    [14, -13, -90, 26, 19, "#70ae83"],
    [-9, -15, -75, 24, 17, "#4b9c80"],
    [12, -16, -69, 24, 18, "#388f7c"],
    [0, -18, -59, 25, 18, "#216f70"],
  ] as [number, number, number, number, number, string][]) {
    const k = (28 - z) / 28;
    const hill = mesh(
      new THREE.SphereGeometry(1, 48, 28),
      material(color),
      source,
    );
    hill.position.copy(at(x, y, z));
    hill.scale.set(width * k, height * k, 3);
  }
  const palettes = [
    ["#1b6671", "#167875", "#27957e", "#508d60"],
    ["#359682", "#5daa85", "#80b679", "#42977c"],
    ["#87bd85", "#a1c985", "#65ab86", "#7fb887"],
  ];
  for (let layer = 2; layer >= 0; layer--) {
    const z = -14 - layer * 18,
      k = (28 - z) / 28;
    const colors = palettes[layer];
    for (let j = 0; j < 12; j++) {
      const x = -16 + j * 2.9 + random(-0.6, 0.6);
      const top =
        (layer === 2 ? 5.4 : layer === 1 ? 3.3 : 0.8) +
        Math.sin(x * 0.26 + layer) * 1.7 +
        random(-1.0, 1.0);
      const root = at(x + random(-1, 1), -11, z);
      const junction = at(x - 0.5, top - 2.4, z);
      const tip = at(x + 0.3, top + 0.9, z);
      stem(
        source,
        [root, at(x - 0.4, -3, z), junction, tip],
        0.12 * k,
        layer === 0 ? "#548782" : "#72ac91",
        0.94,
      );
      for (let b = 0; b < 5; b++) {
        const bx = x + (b - 2) * 0.92;
        const by = top + Math.sin(b * 1.3 + j) * 0.8;
        const point = at(bx, by, z + random(-1, 1));
        stem(
          source,
          [junction, at(x + (b - 2) * 0.35, by - 1, z), point],
          0.038 * k,
          layer === 0 ? "#648b78" : "#82b18b",
          0.95,
        );
        canopy(point, random(1.1, 1.9) * k, colors[(j + b) % 4], j + b);
        for (let twig = 0; twig < 6; twig++) {
          const dx = random(-1.2, 1.2),
            dy = random(-0.38, 0.5);
          const branch = point.clone().add(V(dx * k, dy * k, 0.42 * k));
          for (let l = 0; l < 5; l++)
            leaf(
              source,
              branch
                .clone()
                .add(
                  V((l - 2) * 0.13 * k, Math.sin(l * 1.3) * 0.12 * k, 0.07 * l),
                ),
              random(0.18, 0.32) * k,
              random(0.12, 0.22) * k,
              (l % 2 ? -1 : 1) * random(0.5, 1.8),
              colors[(j + b + 1) % 4],
              "oval",
              false,
            );
        }
        // Sparse modeled leaves interrupt crown outlines without an even bead pattern.
        for (let l = 0; l < 10; l++) {
          const a = random(0, Math.PI * 2);
          leaf(
            source,
            point
              .clone()
              .add(V(Math.cos(a) * 1.25 * k, Math.sin(a) * 0.5 * k, 0.25 * k)),
            random(0.24, 0.48) * k,
            random(0.16, 0.3) * k,
            a - Math.PI / 2,
            colors[(j + b) % 4],
            "oval",
            false,
          );
        }
      }
    }
  }
  // Irregular understory islands overlap the hills. Each plant has stems and
  // small thin blades; size, density and pigment change between depth bands.
  for (let row = 0; row < 4; row++) {
    const z = -10 - row * 9,
      k = (28 - z) / 28;
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * 2.8 + random(-1, 1);
      const y = -8.5 + row * 1.7 + random(-1.2, 1.2);
      const color = ["#2f8874", "#43916c", "#79aa59", "#226e70", "#579e69"][
        (j + row) % 5
      ];
      const center = at(x, y, z);
      canopy(center, random(1.3, 2.3) * k, color, j);
      for (let spray = 0; spray < 7; spray++) {
        const dx = random(-1.5, 1.5),
          dy = random(-0.6, 0.9);
        const tip = center.clone().add(V(dx * k, dy * k, k * 0.65));
        stem(source, [center.clone().add(V(0, -k, 0)), tip], 0.012 * k, color);
        for (let l = 0; l < 5; l++)
          leaf(
            source,
            tip
              .clone()
              .add(V(random(-0.35, 0.35) * k, random(-0.3, 0.3) * k, 0.1)),
            random(0.32, 0.62) * k,
            random(0.18, 0.38) * k,
            random(-2.2, 2.2),
            color,
            "oval",
            false,
          );
      }
    }
  }
  // A few taller, open-grown trees give the upper forest a recognizable skyline.
  for (const [x, y, z, color] of [
    [-6.8, 8.6, -21, "#155d6c"],
    [9.7, 9.4, -27, "#166374"],
    [12.8, 8.5, -19, "#377c70"],
    [-12.4, 10.4, -23, "#235b66"],
  ] as [number, number, number, string][]) {
    const k = (28 - z) / 28;
    const crown = at(x, y, z);
    stem(
      source,
      [at(x + 1, -6, z), at(x - 0.8, y - 4, z), crown],
      0.14 * k,
      color,
      0.97,
    );
    for (let j = 0; j < 7; j++) {
      const dx = (j - 3) * 0.8;
      const tip = crown
        .clone()
        .add(V(dx * k, (0.3 - Math.abs(dx) * 0.32) * k, 0));
      stem(source, [at(x, y - 2.8, z), tip], 0.045 * k, color, 0.98);
      canopy(tip, 0.9 * k, color, j);
    }
  }
  // Close understory is assembled as branching plants, leaving visible trunks
  // and dark openings between differently colored groups.
  for (let j = 0; j < 32; j++) {
    const x = random(-15, 15),
      y = random(-10, -3.4),
      z = random(-12, -5);
    const base = V(x, y, z),
      h = random(1.8, 3.7);
    stem(source, [base, base.clone().add(V(0.2, h, 0))], 0.03, "#348377");
    for (let t = 0; t < 6; t++)
      for (const side of [-1, 1])
        leaf(
          source,
          base.clone().add(V(0.1, (t * h) / 7, 0.1)),
          random(0.65, 1.4),
          random(0.3, 0.65),
          side * 0.95,
          ["#126b70", "#267f70", "#429860", "#76a84f"][j % 4],
          "oval",
          false,
        );
  }
  for (let j = 0; j < 15; j++)
    fern(
      source,
      V(random(-12, 12), random(-11, -6.2), random(-7, -2)),
      random(3, 5),
      random(-1, 1),
      j % 2 ? "#398c6b" : "#76a64f",
    );
}
/** Geometry instances keep thousands of modeled leaves efficient and exportable.
 * Every instance references a closed mesh, never a texture-bearing rectangle. */
function instanceModels(): THREE.Group {
  source.updateMatrixWorld(true);
  const normalized = new Set<THREE.BufferGeometry>();
  const buckets = new Map<
    string,
    {
      geometry: THREE.BufferGeometry;
      material: THREE.Material;
      matrices: THREE.Matrix4[];
      name: string;
    }
  >();
  source.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material))
      return;
    if (!normalized.has(object.geometry)) {
      const normals = object.geometry.getAttribute("normal");
      // Collapsed leaf tips and vertices inside cutouts have no adjacent faces.
      // Give these unused normals a valid unit vector for portable GLB export.
      for (let i = 0; i < normals.count; i++) {
        const x = normals.getX(i),
          y = normals.getY(i),
          z = normals.getZ(i);
        const length = Math.hypot(x, y, z);
        if (length < 0.0001) normals.setXYZ(i, 0, 0, 1);
        else normals.setXYZ(i, x / length, y / length, z / length);
      }
      normalized.add(object.geometry);
    }
    const key = object.geometry.uuid + object.material.uuid;
    if (!buckets.has(key))
      buckets.set(key, {
        geometry: object.geometry,
        material: object.material,
        matrices: [],
        name: object.parent?.name || "botanical-model",
      });
    buckets.get(key)!.matrices.push(object.matrixWorld.clone());
  });
  const result = new THREE.Group();
  result.name = "all-geometry-rainforest";
  for (const entry of buckets.values()) {
    if (entry.matrices.length === 1) {
      const object = new THREE.Mesh(entry.geometry, entry.material);
      object.applyMatrix4(entry.matrices[0]);
      object.name = entry.name;
      result.add(object);
    } else {
      const object = new THREE.InstancedMesh(
        entry.geometry,
        entry.material,
        entry.matrices.length,
      );
      object.name = entry.name;
      entry.matrices.forEach((m, i) => object.setMatrixAt(i, m));
      object.computeBoundingSphere();
      result.add(object);
    }
  }
  source.clear();
  return result;
}
export function createModelGarden(): THREE.Group {
  seed = 3861;
  buildForest();
  seed = 5738;
  buildForeground();
  return instanceModels();
}
