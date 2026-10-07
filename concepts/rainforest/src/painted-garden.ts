import * as THREE from "three";
import "./painted-garden.css";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

// The approved painting is staged on depth-bearing surfaces, with separate
// curved leaf meshes and a fully modeled silk web/spider in front of the forest.
document.body.innerHTML = `<main class="garden-shell"><section class="garden-stage" aria-label="繁花共生：固定镜头的绘画质感三维森林"><div class="garden-controls"><span>繁花共生</span><button id="pause" aria-pressed="false" disabled>暂停动态</button><button id="download-scene" disabled>下载场景</button></div><div class="garden-loading" role="status">正在展开森林…</div></section></main>`;
document.title = "繁花共生 · The living weave";
const stage = document.querySelector<HTMLElement>(".garden-stage")!;
const loading = document.querySelector<HTMLElement>(".garden-loading")!;
const pause = document.querySelector<HTMLButtonElement>("#pause")!;
const download = document.querySelector<HTMLButtonElement>("#download-scene")!;
const sample = new URLSearchParams(location.search).has("sample");
if (sample) document.body.classList.add("color-sample");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#135b50");
const camera = new THREE.PerspectiveCamera(
  THREE.MathUtils.radToDeg(2 * Math.atan(10 / 28)),
  1.5,
  0.1,
  100,
);
camera.position.set(0, 0, 28);
camera.lookAt(0, 0, 0);
camera.name = "approved-fixed-camera";
scene.add(camera);
camera.updateMatrixWorld();
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// The image assets are already color graded. Preserve those colors exactly.
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight("#fff1d5", "#275a4c", 1.6));
const light = new THREE.DirectionalLight("#ffe2aa", 2.1);
light.position.set(-6, 10, 15);
scene.add(light);
const fill = new THREE.DirectionalLight("#b7dbe0", 0.65);
fill.position.set(8, 0, 10);
scene.add(fill);
const clock = { value: 0 };
const v = (x: number, y: number, z = 0): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);
let seed = 628;
function random(a: number, b: number): number {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
}

interface LeafMotion {
  object: THREE.Mesh;
  rest: THREE.Euler;
  phase: number;
}
const movingLeaves: LeafMotion[] = [];
const atlasGeometries: THREE.BufferGeometry[] = [];
let spider: THREE.Group;
const legs: THREE.Group[] = [];
const silkPoints: THREE.Vector3[] = [];

function paintedMaterial(
  texture: THREE.Texture,
  transparent = false,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    transparent,
    alphaTest: transparent ? 0.018 : 0,
    depthWrite: true,
    toneMapped: false,
  });
}

/** Projectively registered curved surfaces preserve the painting at the locked
 * view, while retaining real Z coordinates, depth tests and leaf occlusion. */
function paintedSurface(
  texture: THREE.Texture,
  foreground: boolean,
): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(30, 20, 180, 120);
  const p = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      t = uv.getY(i),
      x = (u - 0.5) * 30,
      y = (t - 0.5) * 20;
    const edges = Math.pow(Math.abs(u - 0.5) * 2, 1.3);
    const z = foreground
      ? 0.6 +
        edges * 1.15 +
        (1 - t) * 0.6 +
        0.18 * Math.sin(u * 19) * Math.sin(t * 9)
      : -16 + 6 * (1 - t) + 1.4 * Math.sin(u * 9 + t * 7);
    const projection = (28 - z) / 28;
    p.setXYZ(i, x * projection, y * projection, z);
  }
  geometry.computeVertexNormals();
  const mat = paintedMaterial(texture, foreground);
  if (foreground) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uGardenTime = clock;
      shader.vertexShader =
        "uniform float uGardenTime;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float edgeMotion = pow(abs(uv.x - 0.5) * 2.0, 2.0);
        transformed.x += sin(uGardenTime * 0.45 + uv.y * 9.0) * 0.009 * edgeMotion;
        transformed.z += sin(uGardenTime * 0.35 + uv.x * 8.0) * 0.012 * edgeMotion;`,
      );
    };
  }
  const object = new THREE.Mesh(geometry, mat);
  object.name = foreground
    ? "foreground-botanical-relief"
    : "receding-forest-relief";
  scene.add(object);
  return object;
}

function leafGeometry(tile: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 14, 20),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      t = uv.getY(i);
    p.setXYZ(
      i,
      u - 0.5,
      t,
      0.15 * Math.sin(t * Math.PI) -
        0.12 * Math.pow((u - 0.5) * 2, 2) * Math.sin(t * Math.PI) -
        t * t * 0.09,
    );
    uv.setXY(i, (u + (tile % 2)) / 2, (t + (tile < 2 ? 1 : 0)) / 2);
  }
  g.computeVertexNormals();
  return g;
}
function addLeaf(
  atlas: THREE.Texture,
  tile: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle: number,
): void {
  const mat = paintedMaterial(atlas, true);
  const leaf = new THREE.Mesh(atlasGeometries[tile], mat);
  leaf.position.set(x, y, z);
  leaf.scale.set(w, h, Math.min(w, h));
  leaf.rotation.set(random(-0.2, 0.2), random(-0.18, 0.18), angle);
  leaf.name = `curved-painted-leaf-${tile}`;
  scene.add(leaf);
  movingLeaves.push({
    object: leaf,
    rest: leaf.rotation.clone(),
    phase: random(0, Math.PI * 2),
  });
}

function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  parent: THREE.Object3D,
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  parent.add(m);
  return m;
}
function tube(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  parent: THREE.Object3D,
  segments = 28,
): THREE.Mesh {
  return mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      segments,
      radius,
      5,
      false,
    ),
    material,
    parent,
  );
}
function buildTreeVolumes(frame: THREE.Texture): void {
  const trunks = new THREE.Group();
  trunks.name = "projection-painted-solid-trunks";
  scene.add(trunks);
  const paths = [
    [
      v(-8.9, -10, 1.3),
      v(-8.7, -4, 1.6),
      v(-8.2, 2, 1.9),
      v(-7.9, 7, 1.5),
      v(-9.1, 11, 1.2),
    ],
    [
      v(11, -10, 1.3),
      v(10.6, -4, 1.7),
      v(10.9, 2, 1.8),
      v(10.4, 8, 1.4),
      v(10.9, 11, 1.1),
    ],
  ];
  paths.forEach((points, index) => {
    const geometry = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      70,
      index === 0 ? 0.48 : 0.32,
      18,
      false,
    );
    const pos = geometry.attributes.position,
      uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const screen = v(pos.getX(i), pos.getY(i), pos.getZ(i)).project(camera);
      uv.setXY(i, screen.x * 0.5 + 0.5, screen.y * 0.5 + 0.5);
    }
    mesh(geometry, paintedMaterial(frame, true), trunks);
  });
  // Fine physical twigs support the silk endpoints in front of the painted flora.
  const twigPaths = [
    [v(-8.2, 4.9, 1.5), v(-6.5, 6.9, 1.55), v(-5.1, 7.25, 1.5)],
    [v(9.6, 4.1, 1.6), v(7.9, 4.8, 1.7), v(6.25, 5.25, 1.6)],
    [v(-8.5, -1, 1.7), v(-6.9, -0.3, 1.8), v(-5.1, 0.05, 1.7)],
    [v(9.3, -1.1, 1.7), v(7.3, -0.35, 1.9), v(5.95, -0.05, 1.8)],
  ];
  for (const points of twigPaths) {
    const path = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(path, 32, 0.047, 10, false);
    const colors: number[] = [];
    const col = new THREE.Color();
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const t = Math.floor(i / 11) / 32;
      col
        .set("#af9ea8")
        .lerp(new THREE.Color("#f5d299"), 0.5 + 0.5 * Math.sin(i * 1.37));
      colors.push(col.r, col.g, col.b);
      const center = path.getPointAt(t),
        p = v(
          geo.attributes.position.getX(i),
          geo.attributes.position.getY(i),
          geo.attributes.position.getZ(i),
        );
      p.sub(center)
        .multiplyScalar(1 - t * 0.75)
        .add(center);
      geo.attributes.position.setXYZ(i, p.x, p.y, p.z);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }), trunks);
  }
}

function buildWeb(): void {
  const web = new THREE.Group();
  web.name = "modeled-spiderweb";
  web.position.set(0.55, 3.05, 2.3);
  scene.add(web);
  const silk = new THREE.MeshBasicMaterial({
    color: "#ead8a2",
    transparent: true,
    opacity: 0.79,
    depthWrite: false,
  });
  const fine = new THREE.MeshBasicMaterial({
    color: "#f1dfb2",
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
  });
  const spokes = 23;
  const spokeAngles = Array.from(
    { length: spokes },
    (_, i) => (i / spokes) * Math.PI * 2 + Math.sin(i * 2.3) * 0.035,
  );
  function edge(a: number, r = 1): THREE.Vector3 {
    const irregular =
      1 + 0.055 * Math.sin(a * 3 + 0.4) + 0.027 * Math.cos(a * 5);
    return v(
      Math.cos(a) * 3.75 * r * irregular,
      Math.sin(a) * 3.05 * r * irregular,
      0.03 * Math.sin(a * 3) * r,
    );
  }
  for (const a of spokeAngles)
    tube(
      [v(0, 0), edge(a, 0.5).add(v(0, -0.018, 0)), edge(a)],
      0.011,
      silk,
      web,
      18,
    );
  const outer = spokeAngles.map((a) => edge(a));
  outer.push(outer[0].clone());
  tube(outer, 0.012, silk, web, 120);
  // The anchor ends align with branch tips on the painted foreground surface.
  const anchors = [
    { a: 2.48, p: v(-5.65, 4.2, -0.8) },
    { a: 0.6, p: v(5.7, 2.2, -0.7) },
    { a: 3.95, p: v(-5.65, -3.0, -0.6) },
    { a: 5.7, p: v(5.4, -3.1, -0.5) },
  ];
  for (const { a, p } of anchors) {
    const start = edge(a);
    tube(
      [
        start,
        start
          .clone()
          .lerp(p, 0.5)
          .add(v(0, -0.08, 0)),
        p,
      ],
      0.011,
      silk,
      web,
      28,
    );
  }
  // A gently sagging continuous spiral, rather than perfectly concentric rings.
  const turns = 15,
    samples = 2400;
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2 * turns,
      r = 0.045 + (0.91 * i) / samples;
    const point = edge(a, r);
    point.y -= Math.sin(a * spokes) ** 2 * 0.034 * r;
    point.z += 0.018 * Math.sin(a * 1.7);
    silkPoints.push(point);
  }
  tube(silkPoints, 0.01, fine, web, 2400);
  const dewGeo = new THREE.SphereGeometry(1, 10, 8);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: "#f4e7c1",
    roughness: 0.13,
    metalness: 0.1,
    transparent: true,
    opacity: 0.7,
  });
  const drops = new THREE.InstancedMesh(dewGeo, dewMat, 55);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 55; i++) {
    dummy.position.copy(silkPoints[Math.floor(random(120, 2300))]);
    const s = random(0.008, 0.017);
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    drops.setMatrixAt(i, dummy.matrix);
  }
  web.add(drops);
  spider = new THREE.Group();
  spider.name = "modeled-golden-spider";
  web.add(spider);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: "#de923d",
    roughness: 0.68,
    emissive: "#7c481b",
    emissiveIntensity: 0.12,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: "#61462c",
    roughness: 0.7,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: "#f5c674",
    roughness: 0.64,
  });
  const body = mesh(new THREE.SphereGeometry(1, 28, 20), bodyMat, spider);
  body.position.set(0, -0.07, 0.12);
  body.scale.set(0.125, 0.18, 0.095);
  const head = mesh(new THREE.SphereGeometry(1, 24, 16), dark, spider);
  head.position.set(0, 0.135, 0.1);
  head.scale.set(0.074, 0.081, 0.062);
  for (let i = 0; i < 4; i++) {
    const mark = mesh(new THREE.SphereGeometry(1, 16, 10), gold, spider);
    mark.position.set(0, -0.17 + i * 0.057, 0.207);
    mark.scale.set(0.074, 0.009, 0.009);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      spider.add(pivot);
      legs.push(pivot);
      tube(
        [
          v(side * 0.035, 0.09 - i * 0.037, 0.1),
          v(side * 0.18, 0.28 - i * 0.14, 0.18),
          v(side * 0.36, 0.38 - i * 0.2, 0.014),
        ],
        0.013,
        bodyMat,
        pivot,
        18,
      );
    }
  spider.scale.setScalar(1.28);
}

async function setup(): Promise<void> {
  const loader = new THREE.TextureLoader();
  const [forest, frame, atlas] = await Promise.all([
    loader.loadAsync("/painted-garden/forest.png"),
    loader.loadAsync("/painted-garden/foreground.png"),
    loader.loadAsync("/painted-garden/leaves.png"),
  ]);
  for (const texture of [forest, frame, atlas]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  paintedSurface(forest, false);
  paintedSurface(frame, true);
  for (let i = 0; i < 4; i++) atlasGeometries.push(leafGeometry(i));
  // Additional independently curved, moving leaves sit in front of the flower frame.
  const placements = [
    [0, -11, -8.6, 2.8, 2.7, 3.7, -0.4],
    [1, -12, -3.2, 2.4, 1.5, 3.2, 0.35],
    [3, -8, -8.8, 2.6, 2.0, 3.2, -0.55],
    [2, -5.5, -9.4, 2.7, 3.0, 3.5, -0.55],
    [0, 11, -7.7, 2.7, 2.3, 3.0, 0.35],
    [1, 11.2, 1.1, 2.5, 1.4, 3.0, -0.4],
    [3, 8, -9.0, 2.8, 2.2, 3.1, 0.5],
    [2, 5.2, -9.7, 2.9, 2.5, 3.7, 0.65],
    [1, -10.7, 4.8, 2.5, 1.1, 2.1, -0.3],
    [0, 12.2, 5.5, 2.6, 1.4, 2.1, 0.4],
    [3, -12.0, -0.3, 2.3, 1.2, 2.0, 0.4],
    [3, 11.6, -2.5, 2.5, 1.3, 2.0, -0.3],
  ];
  for (const [tile, x, y, z, w, h, a] of placements)
    addLeaf(atlas, tile, x, y, z, w, h, a);
  buildTreeVolumes(frame);
  buildWeb();
  stage.dataset.renderState = "ready";
  loading.hidden = true;
  pause.disabled = false;
  download.disabled = false;
}

let paused = sample || matchMedia("(prefers-reduced-motion: reduce)").matches;
let time = 0,
  last = 0;
function updateButton(): void {
  pause.textContent = paused ? "继续动态" : "暂停动态";
  pause.setAttribute("aria-pressed", String(paused));
}
updateButton();
pause.onclick = () => {
  paused = !paused;
  updateButton();
};
const resizeObserver = new ResizeObserver(() => {
  const bounds = stage.getBoundingClientRect();
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = bounds.width / bounds.height;
  camera.updateProjectionMatrix();
});
resizeObserver.observe(stage);
renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  loading.hidden = false;
  loading.textContent = "画面暂时中断，请刷新页面恢复。";
});
renderer.setAnimationLoop((ms: number) => {
  const dt = Math.min((ms - last) / 1000, 0.04);
  last = ms;
  if (!paused) time += dt;
  clock.value = time;
  for (const { object, rest, phase } of movingLeaves) {
    object.rotation.z = rest.z + Math.sin(time * 0.48 + phase) * 0.009;
    object.rotation.x = rest.x + Math.sin(time * 0.35 + phase) * 0.018;
  }
  if (spider) {
    // A short slow walk around the lower-left spiral, without a visible teleport.
    const fraction = 0.775 + Math.sin(time * 0.025) * 0.003;
    const index = Math.floor(fraction * (silkPoints.length - 1));
    spider.position.copy(silkPoints[index]);
    const next = silkPoints[Math.min(index + 1, silkPoints.length - 1)];
    spider.rotation.z =
      Math.atan2(next.y - spider.position.y, next.x - spider.position.x) -
      Math.PI / 2;
    legs.forEach(
      (leg, i) => (leg.rotation.z = Math.sin(time * 4 + i * 1.2) * 0.04),
    );
  }
  renderer.render(scene, camera);
});
void setup().catch((error) => {
  loading.textContent = "森林素材未能载入，请刷新页面重试。";
  loading.setAttribute("role", "alert");
  console.error("Painted garden assets failed to load", error);
});

// Export includes actual geometry, embedded painting textures and the locked
// camera. Procedural wind is a preview effect; the exported scene is static.
download.onclick = async () => {
  download.disabled = true;
  download.textContent = "正在打包…";
  try {
    const exportScene = scene.clone(true);
    const unsupportedLights: THREE.Object3D[] = [];
    exportScene.traverse((object) => {
      if (object instanceof THREE.HemisphereLight)
        unsupportedLights.push(object);
      if (object instanceof THREE.DirectionalLight) {
        object.lookAt(0, 0, 0);
        object.target.position.set(0, 0, -1);
        object.add(object.target);
      }
    });
    unsupportedLights.forEach((object) => object.removeFromParent());
    const data = await new GLTFExporter().parseAsync(exportScene, {
      binary: true,
    });
    if (!(data instanceof ArrayBuffer))
      throw new Error("Expected binary scene");
    let url: string;
    // Vite saves the artifact in the workspace. Published builds use a browser download.
    if (import.meta.env.DEV) {
      const response = await fetch("/__garden-export", {
        method: "POST",
        headers: { "Content-Type": "model/gltf-binary" },
        body: data,
      });
      if (!response.ok) throw new Error("Unable to save scene artifact");
      const result = (await response.json()) as { url: string };
      url = result.url;
    } else {
      url = URL.createObjectURL(
        new Blob([data], { type: "model/gltf-binary" }),
      );
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = "living-weave-painted-garden.glb";
    link.click();
    if (url.startsWith("blob:"))
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    stage.dataset.exportState = "complete";
  } catch (error) {
    console.error("Scene export failed", error);
    download.textContent = "导出失败，重试";
    download.disabled = false;
    return;
  }
  download.disabled = false;
  download.textContent = "再次下载";
};
