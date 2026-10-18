import * as THREE from "three";
import "./painted-garden.css";
import { createModelGarden } from "./model-botany";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

// Entirely geometric scene: no image assets or texture samplers.
document.body.innerHTML = `<main class="garden-shell"><section class="garden-stage" aria-label="繁花共生：固定镜头的全模型三维森林"><div class="garden-controls"><span>繁花共生</span><button id="pause" aria-pressed="false" disabled>暂停动态</button><button id="download-scene" disabled>下载场景</button></div><div class="garden-loading" role="status">正在展开森林…</div></section></main>`;
document.title = "繁花共生 · The living weave";
const stage = document.querySelector<HTMLElement>(".garden-stage")!;
const loading = document.querySelector<HTMLElement>(".garden-loading")!;
const pause = document.querySelector<HTMLButtonElement>("#pause")!;
const download = document.querySelector<HTMLButtonElement>("#download-scene")!;
const sample = new URLSearchParams(location.search).has("sample");
if (sample) document.body.classList.add("color-sample");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#f6c59c");
const camera = new THREE.PerspectiveCamera(
  THREE.MathUtils.radToDeg(2 * Math.atan(10 / 28)),
  1.5,
  0.1,
  200,
);
camera.position.set(0, 0, 28);
camera.lookAt(0, 0, 0);
camera.name = "approved-fixed-camera";
scene.add(camera);
scene.fog = new THREE.Fog("#9ec78f", 65, 190);
camera.updateMatrixWorld();
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// Soft, broad lighting preserves the chosen pigment colors on curved geometry.
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight("#ffffff", "#91bfa1", 2.5));
const light = new THREE.DirectionalLight("#fff5e6", 0.65);
light.position.set(-6, 10, 15);
scene.add(light);
const fill = new THREE.DirectionalLight("#d5efe9", 0.25);
fill.position.set(8, 0, 10);
scene.add(fill);

const v = (x: number, y: number, z = 0): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);
let seed = 628;
function random(a: number, b: number): number {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
}

let spider: THREE.Group;
const legs: THREE.Group[] = [];
const silkPoints: THREE.Vector3[] = [];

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
function buildWeb(): void {
  const web = new THREE.Group();
  web.name = "modeled-spiderweb";
  web.position.set(0.55, 3.05, 2.3);
  scene.add(web);
  const silk = new THREE.MeshBasicMaterial({
    color: "#fff1c0",
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const fine = new THREE.MeshBasicMaterial({
    color: "#fff0bb",
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  });
  const spokes = 23;
  const spokeAngles = Array.from(
    { length: spokes },
    (_, i) => (i / spokes) * Math.PI * 2 + Math.sin(i * 2.3) * 0.035,
  );
  function edge(a: number, r = 1): THREE.Vector3 {
    const irregular =
      1 + 0.085 * Math.sin(a * 3 + 0.4) + 0.055 * Math.cos(a * 5);
    return v(
      Math.cos(a) * 4.9 * r * irregular,
      Math.sin(a) * 3.8 * r * irregular,
      0.03 * Math.sin(a * 3) * r,
    );
  }
  for (const a of spokeAngles)
    tube(
      [v(0, 0), edge(a, 0.5).add(v(0, -0.018, 0)), edge(a)],
      0.008,
      silk,
      web,
      18,
    );
  const outer = spokeAngles.map((a) => edge(a));
  outer.push(outer[0].clone());
  tube(outer, 0.009, silk, web, 120);
  // Four modeled branch tips support the silk in world space.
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
      0.008,
      silk,
      web,
      28,
    );
  }
  // A gently sagging continuous spiral, rather than perfectly concentric rings.
  const turns = 19,
    samples = 2400;
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2 * turns,
      r = 0.045 + (0.91 * i) / samples;
    const point = edge(a, r);
    point.y -= Math.sin(a * spokes) ** 2 * 0.034 * r;
    point.z += 0.018 * Math.sin(a * 1.7);
    silkPoints.push(point);
  }
  tube(silkPoints, 0.007, fine, web, 2400);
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

function setup(): void {
  scene.add(createModelGarden());
  buildWeb();
  stage.dataset.renderState = "ready";
  stage.dataset.geometryOnly = "true";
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
  if (spider) {
    // A short slow walk around the lower-left spiral, without a visible teleport.
    const fraction = (14.63 + Math.sin(time * 0.025) * 0.015) / 19;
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
try {
  setup();
} catch (error) {
  loading.textContent = "场景未能建立，请刷新页面重试。";
  loading.setAttribute("role", "alert");
  console.error("Model garden failed", error);
}

// Static GLB includes all mesh instances and the fixed camera. Preview spider
// motion is procedural and is not an exported animation clip.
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
      const response = await fetch("/__garden-export?kind=model", {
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
    link.download = "living-weave-model-garden.glb";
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
