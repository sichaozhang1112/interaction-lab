import * as THREE from "three";
import { spiders, type SpiderId } from "./spider-species";
import { butterflies, type ButterflyId } from "./butterfly-species";
import { modelControlMarkup } from "./model-control-markup";

import { setupModelMaterialControls } from "./model-material-controls";
import { createArthropod, type Species } from "./arthropod-models";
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
const kind = document.body.dataset.species as Species;
let butterfly: ButterflyId = "morpho";
let spider: SpiderId = "clavata";
let pose = kind === "butterfly" ? 12 : 45;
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
camera.position.set(0, -0.4, 10);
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
const cube = new THREE.Mesh(
  createArthropod(kind, pose, butterfly, spider),
  material,
);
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
shape.innerHTML = `<label for="pose">${kind === "butterfly" ? "展翅角度" : "步足伸展"}<output id="pose-value"></output></label><input id="pose" type="range" min="0" max="${kind === "butterfly" ? 65 : 100}" value="${pose}">`;
{
  const choices = kind === "butterfly" ? butterflies : spiders;
  const selected = kind === "butterfly" ? butterfly : spider;
  const picker = document.createElement("div");
  picker.className = "species-picker";
  picker.setAttribute("role", "group");
  picker.setAttribute(
    "aria-label",
    kind === "butterfly" ? "蝴蝶品种" : "蜘蛛品种",
  );
  picker.innerHTML = choices
    .map(
      (b) =>
        `<button type="button" data-species-choice="${b.id}" aria-pressed="${b.id === selected}">${b.name}</button>`,
    )
    .join("");
  document.body.append(picker);
  picker.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    button.onclick = () => {
      const id = button.dataset.speciesChoice!;
      if (kind === "butterfly") butterfly = id as ButterflyId;
      else spider = id as SpiderId;
      const species = choices.find((b) => b.id === id)!;
      document.querySelector(".scene-heading h1 + .eyebrow")!.textContent =
        `${species.name} · ${species.latin}`;
      picker
        .querySelectorAll("button")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      updatePose();
    };
  });
}
function updatePose() {
  document.getElementById("pose-value")!.textContent =
    `${pose}${kind === "butterfly" ? "°" : "%"}`;
  const old = cube.geometry;
  cube.geometry = createArthropod(kind, pose, butterfly, spider);
  translucency.syncMaterial();
  old.dispose();
}
document.getElementById("pose")!.oninput = (event) => {
  pose = Number((event.target as HTMLInputElement).value);
  updatePose();
};
document.getElementById("reset")!.onclick = () => {
  pose = kind === "butterfly" ? 12 : 45;
  (document.getElementById("pose") as HTMLInputElement).value = String(pose);
  orbit.reset();
  updatePose();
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
  a.download = `${kind === "butterfly" ? butterfly : spider}.png`;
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
updatePose();
renderer.setAnimationLoop(() => {
  orbit.update();
  backdrop.position.copy(camera.position).normalize().multiplyScalar(-5);
  backdrop.quaternion.copy(camera.quaternion);
  translucency.renderMask(renderer, camera);
  print.composer.render();
});
