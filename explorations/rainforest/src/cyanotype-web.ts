import * as THREE from "three";
import { createSilkWeb, createDreamcatcher } from "./silk-web";
import { modelControlMarkup } from "./model-control-markup";

import { setupModelMaterialControls } from "./model-material-controls";
import { setupTranslucency } from "./model-translucency";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { setupModelLighting } from "./model-lighting";
import { setActionIcon, setupPanel } from "./exploration-ui";
import {
  CyanotypeControls,
  applyPictureParameters,
} from "./cyanotype-controls";
import { TreePrint } from "./tree-print";
import type { CyanotypeParameters } from "./cyanotype-parameters";
import "./cyanotype.css";
import "./cyanotype-object.css";

document.getElementById("model-controls")!.innerHTML = modelControlMarkup;
for (const id of ["reset-lighting", "reset-translucency"])
  setActionIcon(
    document.getElementById(id)!,
    "reset",
    id === "reset-lighting" ? "重置光源" : "重置通透显影",
  );
const dreamcatcher = document.body.dataset.species === "dreamcatcher";
const createModel = dreamcatcher ? createDreamcatcher : createSilkWeb;
let density = 60;
let tension = 90;
let depth = 55;
const canvas = document.querySelector<HTMLCanvasElement>("#object")!;
const stage = canvas.parentElement!;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0.8, 0.5, 12);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 5;
orbit.maxDistance = 18;
orbit.autoRotateSpeed = 0.65;
const paper = new THREE.TextureLoader().load(
  new URL(
    "../../../assets/explorations/cyanotype/paper/fiber-paper-01.jpg",
    import.meta.url,
  ).href,
);
paper.colorSpace = THREE.SRGBColorSpace;
scene.background = paper;
// A physical backdrop participates in refraction, so the paper remains visible through the object.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshBasicMaterial({ map: paper }),
);
// Repeat at a moderate scale rather than stretching the fibers over the entire plane.
const backdropTexture = paper.clone();
backdropTexture.wrapS = backdropTexture.wrapT = THREE.RepeatWrapping;
backdropTexture.repeat.set(18, 18);
(backdrop.material as THREE.MeshBasicMaterial).map = backdropTexture;
scene.add(backdrop);
const material = new THREE.MeshPhysicalMaterial({
  color: 0xf0f5ed,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  attenuationDistance: 3,
  side: THREE.FrontSide,
  vertexColors: true,
});
const cube = new THREE.Mesh(createModel(density, tension, depth), material);
scene.add(cube);
const keyLight = new THREE.DirectionalLight(0xf3f7e7, 3);
keyLight.position.set(-3, 5, 4);
scene.add(keyLight);
const rim = new THREE.DirectionalLight(0xbceaff, 2);
rim.position.set(4, 1, -2);
scene.add(rim);

const ambient = new THREE.AmbientLight(0xe5f1f2, 1.3);
scene.add(ambient);
const lightingControls = setupModelLighting(
  renderer,
  scene,
  ambient,
  keyLight,
  rim,
);
const print = new TreePrint(renderer, scene, camera);
print.halftone.uniforms.experiment.value = 2;
const translucency = setupTranslucency(cube, scene, print);
function updatePicture(state: CyanotypeParameters) {
  applyPictureParameters(print, [ambient, keyLight, rim], state);
  lightingControls.setPower(state.illumination / 100);
  // Print a neutral exposure over the shared blue paper; keep the original
  // refracting paper backdrop when examining the unfiltered material.
  const filtered = state.cyanotype || state.halftone;
  scene.background = filtered ? new THREE.Color(0x050505) : paper;
  const backgroundMaterial = backdrop.material as THREE.MeshBasicMaterial;
  backgroundMaterial.map = filtered ? null : backdropTexture;
  backgroundMaterial.color.set(filtered ? 0x050505 : 0xffffff);
  backgroundMaterial.needsUpdate = true;
}
const pictureControls = new CyanotypeControls(
  document.getElementById("object-picture")!,
  {
    closeId: "close-picture",
    tree: false,
    onChange: (state) => updatePicture(state),
  },
);
updatePicture(pictureControls.state);

setupModelMaterialControls(material, () => translucency.syncMaterial());
const shape = document.getElementById("shape-controls")!;
shape.innerHTML = [
  ["density", "织网密度", density],
  ["tension", "蛛丝张力", tension],
  ["depth", dreamcatcher ? "编织起伏" : "层间距离", depth],
]
  .map(
    ([id, label, value]) =>
      `<label for="${id}">${label}<output id="${id}-value">${value}%</output></label><input id="${id}" type="range" min="10" max="100" value="${value}">`,
  )
  .join("");
function rebuild() {
  const old = cube.geometry;
  cube.geometry = createModel(density, tension, depth);
  translucency.syncMaterial();
  old.dispose();
  for (const [id, value] of [
    ["density", density],
    ["tension", tension],
    ["depth", depth],
  ] as const) {
    (document.getElementById(id) as HTMLInputElement).value = String(value);
    document.getElementById(`${id}-value`)!.textContent = `${value}%`;
  }
}
for (const id of ["density", "tension", "depth"]) {
  document.getElementById(id)!.oninput = (event) => {
    const value = Number((event.target as HTMLInputElement).value);
    if (id === "density") density = value;
    else if (id === "tension") tension = value;
    else depth = value;
    rebuild();
  };
}
document.getElementById("reset")!.onclick = () => {
  density = 60;
  tension = 90;
  depth = 55;
  orbit.reset();
  rebuild();
};
document.getElementById("rotate")!.onclick = () => {
  orbit.autoRotate = !orbit.autoRotate;
  setActionIcon(
    document.getElementById("rotate")!,
    orbit.autoRotate ? "pause" : "play",
    orbit.autoRotate ? "暂停旋转" : "自动旋转",
  );
};
setupPanel(
  document.getElementById("settings") as HTMLButtonElement,
  document.getElementById("controls")!,
  pictureControls.closeButton,
);
document.getElementById("capture")!.onclick = () => {
  const a = document.createElement("a");
  a.download = dreamcatcher ? "dreamcatcher.png" : "silk-web.png";
  a.href = canvas.toDataURL("image/png");
  a.click();
};
new ResizeObserver(() => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  print.resize(width, height);
  camera.aspect = width / height;
  if (new URLSearchParams(location.search).has("cover")) {
    camera.zoom = Math.min(1, camera.aspect);
  }
  camera.updateProjectionMatrix();
  // Match the paper's proportions without distorting its grain.
  const aspect = width / height,
    imageAspect = 4 / 3;
  paper.repeat.set(
    Math.min(1, aspect / imageAspect),
    Math.min(1, imageAspect / aspect),
  );
  paper.offset.set((1 - paper.repeat.x) / 2, (1 - paper.repeat.y) / 2);
}).observe(stage);
rebuild();
renderer.setAnimationLoop(() => {
  orbit.update();
  backdrop.position.copy(camera.position).normalize().multiplyScalar(-5);
  backdrop.quaternion.copy(camera.quaternion);
  translucency.renderMask(renderer, camera);
  print.composer.render();
});
