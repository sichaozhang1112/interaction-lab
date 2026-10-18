import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import "./botanical.css";
import {
  createForestBackground,
  disposeForestBackground,
} from "./forest-background";

// A locked perspective view of a deep forest, framed by foreground flowers.
document.body.innerHTML = `
  <div id="app" role="img" aria-label="固定镜头的立体森林：前景花草与蛛网，中景树木与溪流，远景树冠与薄雾；蜘蛛在网的左下方"></div>
  <header class="botanical-header"><span>THE LIVING WEAVE</span><span>BOTANICAL THEATRE / 01</span></header>
  <section class="botanical-title"><p>A SMALL WORLD, WOVEN TOGETHER</p><h1>繁花之间，万物相连。</h1></section>
  <footer class="botanical-footer"><span class="caption" id="status">枝叶相拥，蛛丝慢慢织就</span><button id="pause" aria-pressed="false">暂停织网</button></footer>`;
document.title = "繁花之间 · The living weave";
const sample = new URLSearchParams(location.search).has("sample");
if (sample) document.body.classList.add("color-sample");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#7b9f8d");
scene.fog = new THREE.Fog("#7b9f8d", 34, 102);
const camera = new THREE.PerspectiveCamera(
  30,
  innerWidth / innerHeight,
  0.1,
  160,
);
camera.position.set(0, 0, 24);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector("#app")!.append(renderer.domElement);
scene.add(new THREE.HemisphereLight("#f1f8e7", "#193e30", 2.1));
const key = new THREE.DirectionalLight("#fff0d6", 3.0);
key.position.set(-5, 8, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9 });
key.shadow.normalBias = 0.035;
key.shadow.bias = -0.0002;
scene.add(key);
const fill = new THREE.DirectionalLight("#afdfd1", 1.0);
fill.position.set(7, -2, 8);
scene.add(fill);
const rim = new THREE.DirectionalLight("#ffd5a0", 1.4);
rim.position.set(0, 8, -3);
scene.add(rim);
let seed = 7829;
function random(a = 0, b = 1): number {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
}
const v = (x: number, y: number, z = 0): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string, roughness = 0.5): THREE.MeshStandardMaterial {
  const id = `${color}/${roughness}`;
  if (!materials.has(id))
    materials.set(
      id,
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        side: THREE.DoubleSide,
      }),
    );
  return materials.get(id)!;
}
const plants = new THREE.Group();
scene.add(plants);
function mesh(
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  parent: THREE.Object3D = plants,
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function tube(
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  parent: THREE.Object3D = plants,
  segments = 32,
): THREE.Mesh {
  return mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      segments,
      radius,
      8,
      false,
    ),
    mat,
    parent,
  );
}
const ballGeometry = new THREE.SphereGeometry(1, 16, 12);
function ball(
  pos: THREE.Vector3,
  scale: THREE.Vector3,
  mat: THREE.Material,
  parent: THREE.Object3D = plants,
): THREE.Mesh {
  const m = mesh(ballGeometry, mat, parent);
  m.position.copy(pos);
  m.scale.copy(scale);
  return m;
}
// Curved, tapering woody branches with subtle longitudinal bark ridges.
function branch(points: THREE.Vector3[], radius: number): void {
  const path = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(path, 70, radius, 12, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / 13) / 70;
    const center = path.getPointAt(Math.min(t, 1));
    const p = v(pos.getX(i), pos.getY(i), pos.getZ(i));
    p.sub(center)
      .multiplyScalar(1 - t * 0.82)
      .add(center);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  mesh(geo, material("#655e3d", 0.88));
  for (let j = 0; j < 4; j++) {
    const a = j * 1.57;
    const ridge = Array.from({ length: 36 }, (_, i) => {
      const t = i / 35;
      return path
        .getPointAt(t)
        .add(
          v(
            Math.cos(a) * radius * (1 - t * 0.82),
            0,
            Math.sin(a) * radius * (1 - t * 0.82),
          ),
        );
    });
    tube(ridge, 0.008, material(j % 2 ? "#807955" : "#4c5134", 0.92));
  }
}
const greens = [
  "#28784b",
  "#4d963e",
  "#175b3e",
  "#7ea64a",
  "#2e825c",
  "#648f38",
];
// Smooth parametric surfaces give leaves a central fold, curled edges and veins.
function leafGeometry(kind: number): THREE.BufferGeometry {
  const positions: number[] = [],
    indices: number[] = [];
  const rows = 26,
    cols = 12;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    let width = Math.pow(Math.sin(Math.PI * t), kind === 1 ? 0.55 : 0.85) * 0.5;
    if (kind === 2)
      width *= 0.58 + 0.42 * Math.pow(Math.abs(Math.cos(t * Math.PI * 6)), 0.5);
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      positions.push(
        u * width,
        t,
        0.16 * Math.sin(t * Math.PI) -
          0.14 * u * u * Math.sin(t * Math.PI) +
          0.025 * Math.sin(t * 25) * u * u,
      );
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const leafGeometries = [leafGeometry(0), leafGeometry(1), leafGeometry(2)];
function leaf(
  x: number,
  y: number,
  z: number,
  length: number,
  width: number,
  angle: number,
  kind = 0,
  color = greens[Math.floor(random(0, greens.length))],
): void {
  const g = new THREE.Group();
  plants.add(g);
  g.position.set(x, y, z);
  g.rotation.set(random(-0.25, 0.25), random(-0.35, 0.35), angle);
  const blade = mesh(leafGeometries[kind], material(color), g);
  blade.scale.set(width, length, length * 0.9);
  const veinMat = material("#91b768", 0.65);
  tube(
    [v(0, 0, 0.012), v(0, length * 0.5, length * 0.15), v(0, length, 0)],
    0.009,
    veinMat,
    g,
    16,
  );
  for (let j = 1; j < 8; j++)
    for (const side of [-1, 1]) {
      const t = j / 9,
        w = Math.sin(t * Math.PI) * width * 0.42;
      tube(
        [
          v(0, t * length, Math.sin(t * Math.PI) * length * 0.15 + 0.008),
          v(side * w * 0.55, (t + 0.045) * length, length * 0.07),
          v(side * w, (t + 0.07) * length, 0.025),
        ],
        0.0035,
        veinMat,
        g,
        8,
      );
    }
}
function fern(
  x: number,
  y: number,
  z: number,
  length: number,
  angle: number,
): void {
  const g = new THREE.Group();
  plants.add(g);
  g.position.set(x, y, z);
  g.rotation.z = angle;
  const stem = [v(0, 0), v(0.1, length * 0.4, 0.1), v(0.32, length, 0.04)];
  tube(stem, 0.013, material("#88a553"), g);
  for (let j = 1; j <= 11; j++)
    for (const side of [-1, 1]) {
      const t = j / 12;
      const m = mesh(leafGeometries[0], material(greens[j % 6]), g);
      m.position.set(t * 0.3, t * length, 0.06);
      m.rotation.z = side * (1.08 - t * 0.25);
      m.scale.set(
        length * 0.19 * (1 - t * 0.7),
        length * 0.39 * (1 - t * 0.8),
        0.3,
      );
    }
}
// Broad cupped petals with ruffled rims; smooth vertex normals, no facets.
function petalGeometry(narrow = false): THREE.BufferGeometry {
  const p: number[] = [],
    idx: number[] = [];
  const rows = 22,
    cols = 16;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const width =
        Math.pow(Math.sin(Math.PI * t), narrow ? 0.9 : 0.55) *
        (narrow ? 0.24 : 0.52);
      p.push(
        u * width,
        t,
        0.28 * t * t +
          0.17 * u * u * Math.sin(Math.PI * t) +
          0.008 * Math.sin(u * 12 + t * 9) * t * t,
      );
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const petals = [petalGeometry(), petalGeometry(true)];
const flowerColors = ["#e34459", "#ffbe89", "#a979ce", "#f68b38"];
function flower(
  x: number,
  y: number,
  z: number,
  size: number,
  kind: number,
  color: string,
): void {
  const g = new THREE.Group();
  plants.add(g);
  g.position.set(x, y, z);
  g.rotation.set(random(-0.3, 0.3), random(-0.3, 0.3), random(0, 6.28));
  const layers = kind === 1 ? 4 : kind === 2 ? 2 : 1;
  for (let layer = 0; layer < layers; layer++) {
    const count = kind === 1 ? 11 : kind === 2 ? 5 : 6;
    const shade = new THREE.Color(color)
      .lerp(new THREE.Color(layer % 2 ? "#ffe7c2" : "#b62753"), layer * 0.07)
      .getHexString();
    for (let j = 0; j < count; j++) {
      const m = mesh(
        petals[kind === 1 ? 1 : 0],
        material(`#${shade}`, 0.62),
        g,
      );
      const s = size * (1 - layer * 0.18);
      m.scale.set(s * (kind === 2 ? 0.75 : 1), s, s);
      m.rotation.z = (j / count) * Math.PI * 2 + layer * 0.31;
      m.position.z = layer * 0.14;
      (m.material as THREE.Material).userData.petal = true;
    }
  }
  ball(
    v(0, 0, 0.1),
    v(size * 0.14, size * 0.14, size * 0.11),
    material("#d99833"),
    g,
  );
  for (let j = 0; j < 18; j++) {
    const a = j * 2.4,
      r = size * 0.11 * Math.sqrt(j / 18);
    ball(
      v(Math.cos(a) * r, Math.sin(a) * r, 0.19),
      v(0.023, 0.023, 0.025),
      material("#ffe1a0"),
      g,
    );
  }
  if (kind === 0) {
    tube(
      [
        v(0, 0, 0.1),
        v(0.09 * size, 0.12 * size, 0.36 * size),
        v(0.12 * size, 0.28 * size, 0.53 * size),
      ],
      0.024 * size,
      material("#f4c087"),
      g,
    );
    for (let j = 0; j < 5; j++)
      ball(
        v(
          0.12 * size + Math.cos(j * 1.25) * 0.06,
          0.28 * size + Math.sin(j * 1.25) * 0.06,
          0.53 * size,
        ),
        v(0.035, 0.035, 0.035),
        material("#f8ce68"),
        g,
      );
  }
}
// The user's sketch: full-height floral sides, a dense lower garland, open top.
function buildFrame(height: number): void {
  for (const child of plants.children) {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
  }
  plants.clear();
  seed = 7829;
  const bottom = -height / 2;
  const top = height / 2;
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (8.0 + j * 0.7);
      branch(
        [
          v(x, bottom - 1, -0.4),
          v(x + side * 0.35, -height * 0.14, -0.3),
          v(x - side * 0.25, height * 0.15, -0.5),
          v(x + side * 0.4, top + 1, -0.3),
        ],
        0.32 + j * 0.08,
      );
    }
    branch(
      [
        v(side * 8.3, -height * 0.08),
        v(side * 6.8, height * 0.07, 0.12),
        v(side * 5.2, height * 0.12, 0.2),
        v(side * 4.2, height * 0.14, 0.2),
      ],
      0.21,
    );
    branch(
      [
        v(side * 8.6, height * 0.34),
        v(side * 7.0, height * 0.28, 0.05),
        v(side * 5.8, height * 0.31, 0.1),
        v(side * 4.8, height * 0.25, 0.15),
      ],
      0.16,
    );
    branch(
      [
        v(side * 8.2, -height * 0.33),
        v(side * 6.3, -height * 0.2, 0.1),
        v(side * 4.4, -height * 0.15, 0.2),
      ],
      0.17,
    );
    // Broad leaves occupy the edge; smaller leaves soften the inner silhouette.
    for (let i = 0; i < 92; i++) {
      const t = i / 91;
      leaf(
        side * random(7.0, 10.0),
        bottom + t * height + random(-0.3, 0.3),
        random(-0.1, 0.6),
        random(1.3, 2.5),
        random(0.7, 1.35),
        -side * random(0.35, 2.75),
        i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
      );
    }
    for (let i = 0; i < 14; i++) {
      const y = bottom + ((i + 0.4) / 14) * height;
      fern(
        side * random(6.9, 8.1),
        y,
        0.7,
        random(1.4, 2.2),
        -side * random(0.5, 2.5),
      );
    }
    for (let j = 0; j < 4; j++) {
      const x = side * (6.7 + j * 0.4),
        y = top - j * height * 0.19;
      const points = Array.from({ length: 16 }, (_, i) =>
        v(x + Math.sin(i * 0.38 + j) * 0.2, y - i * 0.21, 0.85),
      );
      tube(points, 0.023, material("#507746"));
      for (let i = 1; i < 16; i++)
        leaf(
          points[i].x,
          points[i].y,
          0.9,
          0.46,
          0.35,
          (i % 2 ? 1 : -1) * 2.2,
          1,
        );
    }
    // Large red and purple flowers alternate with softer apricot and orange.
    for (let i = 0; i < 13; i++) {
      const y = bottom + ((i + 0.45) / 13) * height;
      const color = [0, 2, 0, 1, 2, 3][(i + (side === 1 ? 2 : 0)) % 6];
      flower(
        side * random(7.05, 8.65),
        y,
        1.15 + random(0, 0.25),
        random(0.65, 1.02),
        i % 3,
        flowerColors[color],
      );
      for (let j = 0; j < 3; j++)
        flower(
          side * random(6.8, 9.1),
          y + random(-0.55, 0.55),
          0.95,
          random(0.22, 0.37),
          2,
          flowerColors[(color + j) % 4],
        );
    }
  }
  branch(
    [
      v(-10, bottom + 0.35, -0.3),
      v(-5, bottom + 0.65, -0.1),
      v(0, bottom + 0.5, 0),
      v(5, bottom + 0.55, -0.1),
      v(10, bottom + 0.2, -0.3),
    ],
    0.23,
  );
  for (let i = 0; i < 84; i++) {
    const x = random(-10, 10),
      y = bottom + random(-0.6, Math.max(1.25, height * 0.06));
    leaf(
      x,
      y,
      random(0.2, 0.7),
      random(1.0, 2.0),
      random(0.6, 1.15),
      random(-1.25, 1.25),
      i % 3,
    );
  }
  for (let i = 0; i < 22; i++) {
    const x = -9.5 + (i / 21) * 19,
      y =
        bottom +
        Math.max(1.1, height * 0.085) +
        Math.abs(x) * 0.03 +
        random(-0.28, 0.28);
    flower(
      x,
      y,
      1.35,
      random(0.58, 0.92),
      i % 3,
      flowerColors[[0, 0, 2, 1, 0, 3][i % 6]],
    );
    for (let j = 0; j < 2; j++)
      flower(
        x + random(-0.4, 0.4),
        y + random(-0.7, 0.15),
        1.2,
        random(0.22, 0.35),
        2,
        flowerColors[(i + j) % 4],
      );
  }
  // Merge the rigid plants. Shared source meshes remain available for resizing.
  plants.updateMatrixWorld(true);
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const sources = new Set<THREE.BufferGeometry>();
  const shared = new Set([ballGeometry, ...leafGeometries, ...petals]);
  plants.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
    sources.add(child.geometry);
    const g = child.geometry.clone().applyMatrix4(child.matrixWorld);
    if (!batches.has(child.material)) batches.set(child.material, []);
    batches.get(child.material)!.push(g.index ? g.toNonIndexed() : g);
    if (g.index) g.dispose();
  });
  plants.clear();
  for (const [mat, geometries] of batches) {
    const geometry = mergeGeometries(geometries);
    if (geometry) {
      const merged = mesh(geometry, mat);
      if (mat.userData.petal) merged.receiveShadow = false;
    }
    geometries.forEach((g) => g.dispose());
  }
  for (const source of sources) if (!shared.has(source)) source.dispose();
}

const web = new THREE.Group();
web.position.set(0.3, 1.6, 0.75);
scene.add(web);
const silk = new THREE.LineBasicMaterial({
  color: "#e8edda",
  transparent: true,
  opacity: 0.8,
});
const silkFine = new THREE.LineBasicMaterial({
  color: "#d9e3d4",
  transparent: true,
  opacity: 0.62,
});
const spokes = 24,
  radius = 3.65;
function edge(a: number, r = radius): THREE.Vector3 {
  return v(
    Math.cos(a) * r * (1 + 0.035 * Math.sin(a * 5)),
    Math.sin(a) * r,
    0.015,
  );
}
function line(
  points: THREE.Vector3[],
  mat: THREE.LineBasicMaterial,
  parent: THREE.Object3D = web,
): THREE.Line {
  const l = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    mat,
  );
  parent.add(l);
  return l;
}
for (let i = 0; i < spokes; i++)
  line([v(0, 0), edge((i / spokes) * Math.PI * 2)], silk);
const anchors = [
  v(-4.5, 0.27, -0.55),
  v(3.9, 0.27, -0.55),
  v(-4.7, -3.6, -0.55),
  v(4.1, -3.6, -0.55),
  v(-5.1, 1.73, -0.6),
  v(4.5, 1.73, -0.6),
];
for (const anchor of anchors) {
  const a = Math.atan2(anchor.y, anchor.x);
  line([edge(a), anchor], silk);
}

line(
  Array.from({ length: spokes + 1 }, (_, i) =>
    edge((i / spokes) * Math.PI * 2),
  ),
  silk,
);
const spiral: THREE.Vector3[] = [];
for (let i = 0; i <= 2880; i++) {
  const a = (i / 2880) * Math.PI * 2 * 16,
    r = 0.12 + (i / 2880) * (radius - 0.18);
  const p = edge(a, r);
  p.z = 0.02;
  spiral.push(p);
}
const thread = line(spiral, silkFine);
const dewMaterial = new THREE.MeshPhysicalMaterial({
  color: "#eef8df",
  roughness: 0.12,
  metalness: 0.16,
  transparent: true,
  opacity: 0.86,
});
for (let j = 0; j < 62; j++) {
  const i = Math.floor(random(200, 2880)),
    p = spiral[i];
  ball(p.clone().add(v(0, 0, 0.01)), v(0.014, 0.022, 0.016), dewMaterial, web);
}
const spider = new THREE.Group();
web.add(spider);
ball(v(0, -0.08, 0.1), v(0.1, 0.145, 0.085), material("#ae793c", 0.4), spider);
ball(
  v(0, 0.075, 0.1),
  v(0.067, 0.079, 0.06),
  material("#343c2e", 0.45),
  spider,
);
for (let j = 0; j < 4; j++)
  ball(
    v(0, -0.15 + j * 0.055, 0.177),
    v(0.055, 0.012, 0.012),
    material("#ebc677"),
    spider,
  );
const legs: THREE.Mesh[] = [];
for (const side of [-1, 1])
  for (let j = 0; j < 4; j++)
    legs.push(
      tube(
        [
          v(side * 0.04, 0.065 - j * 0.033, 0.08),
          v(side * 0.17, 0.23 - j * 0.115, 0.16),
          v(side * 0.31, 0.3 - j * 0.17, 0.035),
        ],
        0.016,
        material("#a88648"),
        spider,
        12,
      ),
    );
let paused = sample || matchMedia("(prefers-reduced-motion: reduce)").matches;
let time = 0,
  last = 0;
const pause = document.querySelector<HTMLButtonElement>("#pause")!;
function updatePause(): void {
  pause.textContent = paused ? "继续织网" : "暂停织网";
  pause.setAttribute("aria-pressed", String(paused));
}
updatePause();
pause.onclick = () => {
  paused = !paused;
  updatePause();
};
let forestBackground: THREE.Group | undefined;
function resize(): void {
  const height = 20 / (innerWidth / innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 48));
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  web.position.y = height * 0.12;
  web.scale.y = height / (40 / 3);
  spider.scale.set(2.2, 2.2 / web.scale.y, 2.2);
  key.shadow.camera.top = height / 2 + 2;
  key.shadow.camera.bottom = -height / 2 - 2;
  key.shadow.camera.updateProjectionMatrix();
  buildFrame(height);
  if (forestBackground) disposeForestBackground(forestBackground);
  forestBackground = createForestBackground(height);
  scene.add(forestBackground);
}
let resizeTimer: ReturnType<typeof setTimeout>;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 160);
});
resize();

renderer.setAnimationLoop((ms: number) => {
  const dt = Math.min((ms - last) / 1000, 0.05);
  last = ms;
  if (!paused) time += dt;
  // The spider works on the lower-left arc, as positioned in the sketch.
  const progress = 0.8515625 + ((time / 100) % 1) * 0.005;
  const index = Math.min(2880, Math.floor(progress * 2880));
  thread.geometry.setDrawRange(0, index + 1);
  spider.position.copy(spiral[index]);
  spider.rotation.z =
    Math.atan2(spiral[index].y, spiral[index].x) + Math.PI / 2;
  legs.forEach((leg, i) => (leg.rotation.z = Math.sin(time * 6 + i) * 0.035));
  renderer.render(scene, camera);
});
