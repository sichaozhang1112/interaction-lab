import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import "./style.css";
import { applyPalette, palettes } from "./palettes";

const params = new URLSearchParams(location.search);
const paletteKey = params.get("palette") ?? "living";

// Seeded geometry makes this art study reproducible across visits.
let seed = 614;
function rand(min = 0, max = 1): number {
  seed = (seed * 16807) % 2147483647;
  return min + (seed / 2147483647) * (max - min);
}
const scene = new THREE.Scene();
scene.background = new THREE.Color("#203e40");
scene.fog = new THREE.FogExp2("#3a6260", 0.029);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.querySelector("#app")!.append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(
  48,
  innerWidth / innerHeight,
  0.1,
  150,
);
camera.position.set(12, 8, 23);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4, -5);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 3;
controls.maxDistance = 48;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(
  new UnrealBloomPass(
    new THREE.Vector2(innerWidth, innerHeight),
    0.48,
    0.65,
    0.95,
  ),
);
composer.addPass(new OutputPass());
scene.add(new THREE.HemisphereLight("#c0eadd", "#173b30", 2.3));
const sun = new THREE.DirectionalLight("#ffe5a9", 4.2);
sun.position.set(-8, 22, -16);
scene.add(sun);
const rim = new THREE.DirectionalLight("#fa6c5c", 1.4);
rim.position.set(13, 8, -8);
scene.add(rim);
const fill = new THREE.DirectionalLight("#64e2df", 0.7);
fill.position.set(0, 9, 20);
scene.add(fill);
const materialCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, glow = 0): THREE.MeshStandardMaterial {
  const key = `${color}/${glow}`;
  if (!materialCache.has(key))
    materialCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: 0.86,
        side: THREE.DoubleSide,
        emissive: color,
        emissiveIntensity: glow,
      }),
    );
  return materialCache.get(key)!;
}
function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  parent: THREE.Object3D = scene,
): THREE.Mesh {
  const object = new THREE.Mesh(geometry, material);
  parent.add(object);
  return object;
}
// Consolidate rigid plant parts while preserving the animated root pivot.
function consolidate(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
    const geometry = child.geometry.clone();
    geometry.applyMatrix4(inverse.clone().multiply(child.matrixWorld));
    if (geometry.index) {
      const flat = geometry.toNonIndexed();
      geometry.dispose();
      if (!batches.has(child.material)) batches.set(child.material, []);
      batches.get(child.material)!.push(flat);
    } else {
      if (!batches.has(child.material)) batches.set(child.material, []);
      batches.get(child.material)!.push(geometry);
    }
  });
  group.clear();
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    if (merged) mesh(merged, material, group);
    geometries.forEach((geometry) => geometry.dispose());
  }
}
const sphere = new THREE.IcosahedronGeometry(1, 0);
function stone(
  parent: THREE.Object3D,
  position: THREE.Vector3,
  scale: THREE.Vector3,
  color: string,
  glow = 0,
): THREE.Mesh {
  const object = mesh(sphere, mat(color, glow), parent);
  object.position.copy(position);
  object.scale.copy(scale);
  return object;
}
function branch(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r1: number,
  r2: number,
  color: string,
  parent: THREE.Object3D = scene,
): THREE.Mesh {
  const object = mesh(
    new THREE.CylinderGeometry(r2, r1, a.distanceTo(b), 5),
    mat(color),
    parent,
  );
  object.position.copy(a).add(b).multiplyScalar(0.5);
  object.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    b.clone().sub(a).normalize(),
  );
  return object;
}
const v = (x: number, y: number, z: number): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);
function curve(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  parent: THREE.Object3D = scene,
): THREE.Mesh {
  return mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      20,
      radius,
      4,
      false,
    ),
    material,
    parent,
  );
}
// One pointed, folded blade, reused for ferns, palms and broad tropical leaves.
const leafGeometry = new THREE.BufferGeometry();
leafGeometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(
    [
      0, 0, 0, -0.42, 0.08, 0.35, 0, 0.24, 0.5, 0.42, 0.08, 0.35, -0.28, 0.04,
      0.78, 0, 0.18, 0.85, 0.28, 0.04, 0.78, 0, -0.09, 1.2,
    ],
    3,
  ),
);
leafGeometry.setIndex([
  0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6,
]);
leafGeometry.computeVertexNormals();
const leafColors = [
  "#1e7861",
  "#418c52",
  "#72a84a",
  "#176956",
  "#93b556",
  "#256a68",
];
const swayers: THREE.Group[] = [];
function leaf(
  parent: THREE.Object3D,
  length: number,
  width: number,
  color: string,
  angle: number,
  tilt = 0,
): THREE.Mesh {
  const object = mesh(leafGeometry, mat(color), parent);
  object.scale.set(width, length * 0.5, length);
  object.rotation.set(tilt, angle, 0);
  return object;
}
function fern(x: number, z: number, size: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0.15, z);
  group.rotation.y = rand(0, 6.28);
  scene.add(group);
  swayers.push(group);
  for (let j = 0; j < 6; j++) {
    const frond = new THREE.Group();
    group.add(frond);
    frond.rotation.y = (j * Math.PI) / 3;
    frond.rotation.x = -0.45;
    branch(
      v(0, 0, 0),
      v(0, 0.4 * size, 1.6 * size),
      0.022,
      0.009,
      "#719051",
      frond,
    );
    for (let k = 0; k < 7; k++)
      for (const side of [-1, 1]) {
        const blade = leaf(
          frond,
          size * (0.68 - k * 0.065),
          size * (0.4 - k * 0.035),
          leafColors[j % 6],
          side * 1.1,
          -0.12,
        );
        blade.position.set(0, k * 0.05 * size, k * 0.21 * size);
      }
  }
  consolidate(group);
}
function tree(x: number, z: number, height: number, species: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  const bark = ["#42584b", "#5d5c49", "#344c48"][species % 3];
  const bend = rand(-1.8, 1.8);
  const radius = height * 0.042;
  const points = [
    v(0, 0, 0),
    v(bend * 0.3, height * 0.35, 0.3),
    v(bend, height * 0.7, -0.4),
    v(bend * 0.65, height, 0),
  ];
  for (let j = 0; j < 3; j++)
    branch(
      points[j],
      points[j + 1],
      radius * (1 - j * 0.23),
      radius * (0.76 - j * 0.22),
      bark,
      group,
    );
  for (let j = 0; j < 5; j++) {
    const a = j * 1.256;
    branch(
      v(Math.cos(a) * radius * 4, 0, Math.sin(a) * radius * 4),
      v(0, height * 0.22, 0),
      radius * 0.25,
      radius * 0.55,
      bark,
      group,
    );
  }
  if (species === 1) {
    const crown = new THREE.Group();
    crown.position.copy(points[3]);
    group.add(crown);
    swayers.push(crown);
    for (let j = 0; j < 11; j++) {
      const frond = new THREE.Group();
      crown.add(frond);
      frond.rotation.y = j * 0.571;
      frond.rotation.x = -0.3;
      curve(
        [v(0, 0, 0), v(0, 0.7, 1.5), v(0, -0.2, 3), v(0, -1.2, 4.1)],
        0.035,
        mat("#718d48"),
        frond,
      );
      for (let k = 0; k < 9; k++)
        for (const side of [-1, 1]) {
          const blade = leaf(
            frond,
            1.5 - k * 0.11,
            0.45,
            leafColors[(j + k) % 6],
            side * 1.1,
            -0.3,
          );
          blade.position.set(0, 0.5 - k * k * 0.018, k * 0.4 + 0.4);
        }
    }
    consolidate(crown);
  } else {
    for (let j = 0; j < 7; j++) {
      const angle = j * 2.4;
      const start = points[2].clone();
      const end = v(
        bend + Math.cos(angle) * height * 0.23,
        height * (0.78 + rand(0, 0.28)),
        Math.sin(angle) * height * 0.23,
      );
      branch(start, end, radius * 0.35, 0.06, bark, group);
      for (let k = 0; k < 3; k++)
        stone(
          group,
          end.clone().add(v(rand(-1.3, 1.3), rand(-0.3, 1), rand(-1.3, 1.3))),
          v(height * 0.16, height * 0.08, height * 0.14),
          leafColors[(j + k + species) % 6],
        );
    }
  }
  if (height > 10)
    for (let j = 0; j < 3; j++) {
      const xx = bend + rand(-2, 2);
      const zz = rand(-2, 2);
      curve(
        [
          v(xx, height * 0.85, zz),
          v(xx + 0.8, height * 0.58, zz + 0.2),
          v(xx - 0.5, height * 0.25, zz + 0.8),
          v(xx + 1, 0.4, zz),
        ],
        0.036,
        mat("#567d47"),
        group,
      );
      for (let k = 0; k < 6; k++) {
        const l = leaf(group, 0.5, 0.35, "#87a456", rand(0, 6));
        l.position.set(xx + 0.3, height * (0.2 + k * 0.1), zz + 0.4);
      }
    }
  if (species !== 1) consolidate(group);
}
// Terrain and the open serpentine river preserve a breathing space between dense banks.
const terrain = mesh(new THREE.PlaneGeometry(100, 110, 35, 35), mat("#244b3c"));
terrain.rotation.x = -Math.PI / 2;
terrain.position.set(0, -0.12, -20);
const riverX = (z: number): number => Math.sin(z * 0.12) * 3 - 1;
const riverVertices: number[] = [];
for (let j = 0; j <= 100; j++) {
  const z = 22 - j * 0.75;
  const x = riverX(z);
  riverVertices.push(x - 2.2, 0.015, z, x + 2.2, 0.015, z);
}
const riverIndices: number[] = [];
for (let j = 0; j < 100; j++)
  riverIndices.push(
    j * 2,
    j * 2 + 1,
    j * 2 + 2,
    j * 2 + 1,
    j * 2 + 3,
    j * 2 + 2,
  );
const waterGeo = new THREE.BufferGeometry();
waterGeo.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(riverVertices, 3),
);
waterGeo.setIndex(riverIndices);
waterGeo.computeVertexNormals();
mesh(
  waterGeo,
  new THREE.MeshStandardMaterial({
    color: "#287d78",
    metalness: 0.65,
    roughness: 0.26,
    emissive: "#1b645c",
    emissiveIntensity: 0.28,
  }),
);
for (let j = 0; j < 95; j++) {
  const z = rand(-48, 15),
    side = rand() > 0.5 ? 1 : -1;
  const x = riverX(z) + side * rand(5, 25);
  if (!(z > 5 && x > 0)) tree(x, z, rand(8, 19), j % 3);
}
// Hero trees frame a large, readable silver web on the near right bank.
tree(7, 1, 13, 0);
tree(12, -1, 15, 1);
tree(-8, 5, 14, 0);
for (let j = 0; j < 115; j++) {
  const z = rand(-35, 18);
  const x = riverX(z) + (rand() > 0.5 ? 1 : -1) * rand(3.2, 19);
  fern(x, z, rand(0.45, 1.4));
}
for (let j = 0; j < 90; j++) {
  const z = rand(-34, 20);
  const x = riverX(z) + (rand() > 0.5 ? 1 : -1) * rand(2.3, 3.7);
  stone(
    scene,
    v(x, 0.18, z),
    v(rand(0.3, 0.9), rand(0.2, 0.6), rand(0.3, 0.8)),
    j % 3 === 0 ? "#679376" : "#446257",
  );
}
function flower(x: number, z: number, size: number, color: string): void {
  const group = new THREE.Group();
  scene.add(group);
  group.position.set(x, 0.1, z);
  swayers.push(group);
  curve(
    [v(0, 0, 0), v(0.15, size * 0.5, 0), v(0, size, 0)],
    0.045,
    mat("#4a8758"),
    group,
  );
  for (let j = 0; j < 3; j++) {
    const l = leaf(group, size * 0.8, size * 0.65, "#43845d", j * 2.1, -0.6);
    l.position.y = size * 0.2;
  }
  const head = new THREE.Group();
  group.add(head);
  head.position.y = size;
  for (let j = 0; j < 7; j++) {
    const petal = leaf(head, size * 0.64, size * 0.7, color, j * 0.897, -0.35);
    petal.position.y = 0.08;
  }
  stone(head, v(0, 0.15, 0), v(0.16, 0.2, 0.16), "#ffcb69", 0.8);
  consolidate(group);
}
for (let j = 0; j < 75; j++) {
  const z = rand(-15, 17),
    x = riverX(z) + (rand() > 0.5 ? 1 : -1) * rand(3.5, 13);
  flower(
    x,
    z,
    rand(0.65, 1.7),
    ["#e36b83", "#efa176", "#aba1dc", "#f3c87d"][j % 4],
  );
}
// Mixed flower colonies bring all four accents together on the green riverbanks.
// Keep this addition specific to the selected synthesis so previous studies stay comparable.
if (paletteKey === "living") {
  const flowerSources = ["#e36b83", "#efa176", "#aba1dc", "#f3c87d"];
  const colonies = [
    [4.2, 11],
    [-4.8, 10],
    [5, 5],
    [-6, 3],
    [4.3, -2],
    [-7, -6],
  ];
  colonies.forEach(([x, z], colony) => {
    for (let j = 0; j < 4; j++) {
      const angle = j * 2.4 + colony;
      flower(
        x + Math.cos(angle) * 0.7,
        z + Math.sin(angle) * 0.85,
        1.3 + ((j + colony) % 3) * 0.35,
        flowerSources[(j + colony) % 4],
      );
    }
  });
}
for (const [x, z] of [
  [-6, 13],
  [-7, 11],
  [7, 13],
  [9, 9],
]) {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);
  scene.add(g);
  swayers.push(g);
  for (let j = 0; j < 7; j++)
    leaf(g, rand(3, 5), rand(1.8, 2.8), leafColors[j % 6], j * 0.897, -0.75);
}
// Pale shafts sit behind the hero subjects, catching atmospheric pollen.
const beamMaterial = new THREE.MeshBasicMaterial({
  color: "#fff3bc",
  transparent: true,
  opacity: 0.035,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});
for (let j = 0; j < 7; j++) {
  const beam = mesh(
    new THREE.CylinderGeometry(0.25, 1.9, 24, 12, 1, true),
    beamMaterial,
  );
  beam.position.set(-13 + j * 4, 12, -15 - j * 1.5);
  beam.rotation.z = -0.36;
}
const pollenCount = 230;
const pollenBase: THREE.Vector3[] = [];
const pollenArray = new Float32Array(pollenCount * 3);
for (let j = 0; j < pollenCount; j++)
  pollenBase.push(v(rand(-20, 20), rand(0.5, 15), rand(-30, 15)));
const pollenGeo = new THREE.BufferGeometry();
pollenGeo.setAttribute("position", new THREE.BufferAttribute(pollenArray, 3));
scene.add(
  new THREE.Points(
    pollenGeo,
    new THREE.PointsMaterial({
      color: "#ffe4a0",
      size: 0.055,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  ),
);
// Butterfly wings are independent pivots with bold graphic eyespots.
interface Flyer {
  group: THREE.Group;
  wings: THREE.Group[];
  phase: number;
  center: THREE.Vector3;
  kind: "bird" | "butterfly";
}
const flyers: Flyer[] = [];
function butterfly(center: THREE.Vector3, index: number): void {
  const group = new THREE.Group();
  scene.add(group);
  const wings: THREE.Group[] = [];
  const colors = ["#f5ab57", "#65d8d4", "#dca3f1", "#ee7f8a"];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    group.add(wing);
    wings.push(wing);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(side * 0.65, 0.4);
    shape.lineTo(side * 0.95, 0.26);
    shape.lineTo(side * 0.8, -0.13);
    shape.lineTo(side * 0.6, -0.54);
    shape.lineTo(side * 0.2, -0.35);
    shape.lineTo(0, 0);
    const m = mesh(
      new THREE.ShapeGeometry(shape),
      mat(colors[index % 4], 0.25),
      wing,
    );
    m.rotation.x = -Math.PI / 2;
    const spot = mesh(new THREE.CircleGeometry(0.105, 7), mat("#26364c"), wing);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(side * 0.6, 0.015, -0.16);
    const eye = mesh(
      new THREE.CircleGeometry(0.047, 6),
      mat("#fce6a0", 0.5),
      wing,
    );
    eye.rotation.x = -Math.PI / 2;
    eye.position.set(side * 0.6, 0.022, -0.16);
  }
  stone(group, v(0, 0, 0), v(0.06, 0.065, 0.34), "#28382f");
  group.scale.setScalar(index < 4 ? 0.65 : 0.4);
  flyers.push({ group, wings, phase: index * 1.73, center, kind: "butterfly" });
}
for (let j = 0; j < 18; j++)
  butterfly(v(rand(-9, 9), rand(1.8, 6), rand(-12, 12)), j);
function bird(index: number): void {
  const group = new THREE.Group();
  scene.add(group);
  const wings: THREE.Group[] = [];
  stone(
    group,
    v(0, 0, 0),
    v(0.18, 0.22, 0.6),
    index % 2 ? "#e7a45d" : "#7ac2be",
  );
  stone(group, v(0, 0.13, -0.45), v(0.19, 0.2, 0.2), "#2c5260");
  branch(v(0, 0.12, -0.6), v(0, 0.08, -0.88), 0.12, 0, "#f9c471", group);
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    group.add(wing);
    wings.push(wing);
    const blade = leaf(
      wing,
      1.1,
      0.85,
      index % 2 ? "#de6d4e" : "#3d91a1",
      (side * Math.PI) / 2,
    );
    blade.rotation.z = side * 0.1;
  }
  const tail = leaf(group, 0.65, 0.3, "#365963", 0);
  tail.position.z = 0.3;
  flyers.push({
    group,
    wings,
    phase: index * 2.1,
    center: v(0, 8 + index * 0.5, -8 - index * 3),
    kind: "bird",
  });
}
for (let j = 0; j < 7; j++) bird(j);
// Radial spokes anchor to branches; a growing spiral follows the spider's route.
const webGroup = new THREE.Group();
webGroup.position.set(4.4, 4.7, 6);
webGroup.rotation.y = -0.16;
scene.add(webGroup);
const silk = new THREE.LineBasicMaterial({
  color: "#f1f4dd",
  transparent: true,
  opacity: 0.67,
});
const webRadius = 2.15,
  spokes = 18;
const spokePositions: number[] = [];
for (let j = 0; j < spokes; j++) {
  const a = (j / spokes) * Math.PI * 2;
  spokePositions.push(
    0,
    0,
    0,
    Math.cos(a) * webRadius,
    Math.sin(a) * webRadius,
    0.02,
  );
}
const spokeGeo = new THREE.BufferGeometry();
spokeGeo.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(spokePositions, 3),
);
webGroup.add(new THREE.LineSegments(spokeGeo, silk));
const spiralPoints: THREE.Vector3[] = [];
for (let j = 0; j <= 1800; j++) {
  const a = (j / 1800) * Math.PI * 2 * 11;
  const r = 0.12 + (j / 1800) * (webRadius - 0.15);
  spiralPoints.push(v(Math.cos(a) * r, Math.sin(a) * r, 0.025));
}
const spiralGeo = new THREE.BufferGeometry().setFromPoints(spiralPoints);
const spiral = new THREE.Line(spiralGeo, silk);
webGroup.add(spiral);
for (const [a, b] of [
  [v(-2.15, 0, 0), v(-3.4, -4.4, -0.3)],
  [v(0, 2.15, 0), v(0.4, 6.4, -0.2)],
  [v(2.15, 0, 0), v(5, 3, -1)],
  [v(0, -2.15, 0), v(3, -4.8, 1)],
])
  curve(
    [
      a,
      a
        .clone()
        .lerp(b, 0.5)
        .add(v(0, -0.12, 0)),
      b,
    ],
    0.009,
    mat("#c3d4b2", 0.25),
    webGroup,
  );
const spider = new THREE.Group();
webGroup.add(spider);
stone(spider, v(0, 0, 0.13), v(0.14, 0.19, 0.14), "#e4ae63");
stone(spider, v(0, 0.22, 0.12), v(0.09, 0.11, 0.09), "#2a3330");
const legs: THREE.Group[] = [];
for (const side of [-1, 1])
  for (let j = 0; j < 4; j++) {
    const leg = new THREE.Group();
    spider.add(leg);
    legs.push(leg);
    const start = v(side * 0.07, 0.11 - j * 0.07, 0.12),
      knee = v(side * 0.29, 0.32 - j * 0.16, 0.24),
      end = v(side * 0.43, 0.4 - j * 0.22, 0.04);
    branch(start, knee, 0.019, 0.013, "#283b35", leg);
    branch(knee, end, 0.013, 0.006, "#283b35", leg);
  }
for (let j = 0; j < 33; j++) {
  const a = rand(0, Math.PI * 2),
    r = rand(0.4, 2.1);
  stone(
    webGroup,
    v(Math.cos(a) * r, Math.sin(a) * r, 0.03),
    v(0.025, 0.04, 0.025),
    "#daeede",
    0.6,
  );
}
const ripples: THREE.Mesh[] = [];
for (let j = 0; j < 16; j++) {
  const z = rand(-25, 17);
  const r = mesh(
    new THREE.RingGeometry(0.36, 0.38, 32),
    new THREE.MeshBasicMaterial({
      color: "#9cd7b9",
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  r.rotation.x = -Math.PI / 2;
  r.position.set(riverX(z) + rand(-1.5, 1.5), 0.035, z);
  ripples.push(r);
}
const paletteName = applyPalette(scene, paletteKey);
if (paletteName) {
  const palette = palettes[paletteKey];
  sun.color.set(palette.light);
  rim.color.set(palette.rim);
  fill.color.set("#dce4e5");
  if (palette.vivid) {
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    sun.intensity = 2.2;
    rim.intensity = 0.75;
    fill.intensity = 0.45;
    const bloom = composer.passes.find(
      (pass) => pass instanceof UnrealBloomPass,
    );
    if (bloom instanceof UnrealBloomPass) bloom.strength = 0.12;
  }
  const skyLight = scene.children.find(
    (object) => object instanceof THREE.HemisphereLight,
  );
  if (skyLight instanceof THREE.HemisphereLight) {
    skyLight.color.set("#e8ece9");
    skyLight.groundColor.set(palette.bark);
    if (palette.vivid) skyLight.intensity = 1.7;
  }
}
const sample = params.has("sample");
if (sample) document.body.classList.add("color-sample");
let paused = sample,
  mode = "wide",
  time = sample ? 16 : 0,
  last = 0;
const views = {
  wide: { eye: v(12, 8, 23), target: v(0, 4, -5) },
  web: { eye: v(5.8, 5.5, 13), target: v(4.4, 4.7, 6) },
};
let transition: { eye: THREE.Vector3; target: THREE.Vector3 } | null = null;
function setMode(next: "wide" | "web" | "tour"): void {
  mode = next;
  document
    .querySelectorAll(".controls button")
    .forEach((b) => b.classList.toggle("active", b.id === next));
  if (next !== "tour") transition = views[next];
  document.querySelector("#status")!.textContent =
    next === "web"
      ? "架桥 · 锚定 · 螺旋织就"
      : next === "tour"
        ? "沿着溪流，缓缓前行"
        : "雨林正在呼吸";
}
for (const id of ["wide", "web", "tour"] as const)
  document.getElementById(id)!.onclick = () => setMode(id);
document.getElementById("pause")!.onclick = () => {
  paused = !paused;
  document.getElementById("pause")!.textContent = paused ? "继续" : "暂停";
  document
    .getElementById("pause")!
    .setAttribute("aria-pressed", String(paused));
};
renderer.domElement.addEventListener("dblclick", () => setMode("wide"));
controls.addEventListener("start", () => {
  transition = null;
  if (mode === "tour") setMode("wide");
  transition = null;
});
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
renderer.setAnimationLoop((ms: number) => {
  const dt = Math.min((ms - last) / 1000, 0.05);
  last = ms;
  if (!paused) time += dt;
  swayers.forEach((g, i) => {
    g.rotation.z = Math.sin(time * 0.7 + i) * 0.026;
  });
  flyers.forEach((f) => {
    const t = time * (f.kind === "bird" ? 0.36 : 0.45) + f.phase;
    if (f.kind === "bird") {
      f.group.position.set(
        Math.sin(t) * 10,
        f.center.y + Math.sin(t * 2) * 0.6,
        f.center.z + Math.cos(t) * 6,
      );
      f.group.rotation.y = Math.atan2(Math.cos(t) * 10, -Math.sin(t) * 6);
    } else {
      f.group.position
        .copy(f.center)
        .add(
          v(
            Math.sin(t) * 1.8,
            Math.sin(t * 1.7) * 0.65,
            Math.cos(t * 0.8) * 1.3,
          ),
        );
      f.group.rotation.y = Math.sin(t) * 0.8;
    }
    f.wings.forEach(
      (w, i) =>
        (w.rotation.z =
          (i === 0 ? -1 : 1) *
          Math.sin(time * (f.kind === "bird" ? 8 : 18) + f.phase) *
          0.75),
    );
  });
  const progress = (time * 0.028 + 0.28) % 1;
  const point = spiralPoints[Math.floor(progress * 1800)];
  spider.position.copy(point);
  spider.rotation.z = Math.atan2(point.y, point.x) + Math.PI / 2;
  spiralGeo.setDrawRange(0, Math.max(70, Math.floor(progress * 1800)));
  legs.forEach((leg, i) => (leg.rotation.z = Math.sin(time * 9 + i) * 0.065));
  webGroup.rotation.x = Math.sin(time * 0.8) * 0.016;
  pollenBase.forEach((p, i) => {
    pollenArray[i * 3] = p.x + Math.sin(time * 0.2 + i) * 0.7;
    pollenArray[i * 3 + 1] = p.y + Math.sin(time * 0.35 + i) * 0.35;
    pollenArray[i * 3 + 2] = p.z + Math.cos(time * 0.22 + i) * 0.5;
  });
  pollenGeo.attributes.position.needsUpdate = true;
  ripples.forEach((r, i) => {
    const p = (time * 0.22 + i * 0.17) % 1;
    r.scale.setScalar(1 + p * 2);
    (r.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.2;
  });
  if (transition) {
    camera.position.lerp(transition.eye, 0.045);
    controls.target.lerp(transition.target, 0.045);
    if (camera.position.distanceTo(transition.eye) < 0.015) transition = null;
  }
  if (mode === "tour" && !paused) {
    camera.position.set(
      10 + Math.sin(time * 0.11) * 8,
      7 + Math.sin(time * 0.16) * 1.3,
      18 + Math.cos(time * 0.11) * 6,
    );
    controls.target.set(0, 4, -7);
  }
  controls.update();
  composer.render();
});
// Read-only diagnostics used by visual QA, with no extra product UI.
Object.assign(window, {
  rainforest: {
    scene,
    renderer,
    camera,
    get time() {
      return time;
    },
    get mode() {
      return mode;
    },
    flyers,
    spider,
    spiralGeo,
  },
});
window.addEventListener("error", (event) => {
  document.querySelector("#error")!.textContent =
    `场景遇到问题：${event.message}`;
});
