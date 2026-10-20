import * as THREE from "three";
import { modelControlMarkup } from "./model-control-markup";

import { presets, type Preset, applyModelMaterial } from "./model-material";
import { setupTranslucency } from "./model-translucency";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { setupModelLighting } from "./model-lighting";
import { setActionIcon } from "./exploration-ui";
import {
  CyanotypeControls,
  applyPictureParameters,
} from "./cyanotype-controls";
import { TreePrint } from "./tree-print";
import type { CyanotypeParameters } from "./cyanotype-parameters";
import "./cyanotype-paper.css";
import "./cyanotype-object.css";

document.getElementById("model-controls")!.innerHTML = modelControlMarkup;
for (const id of ["reset-lighting", "reset-translucency"])
  setActionIcon(
    document.getElementById(id)!,
    "reset",
    id === "reset-lighting" ? "重置光源" : "重置通透显影",
  );
let selected: Preset = "plastic";
let values = {
  ...presets.plastic,
  transmission: 77,
  ior: 149,
  reflection: 0,
  radius: 45,
};
const storageKey = "cyanotype-object-material-v1";
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  if (saved && saved.selected in presets) {
    selected = saved.selected;
    for (const key of Object.keys(values) as (keyof typeof values)[]) {
      if (Number.isFinite(saved.values?.[key])) values[key] = saved.values[key];
    }
  }
} catch {
  /* Unavailable or obsolete saved settings use defaults. */
}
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
camera.position.set(4, 3, 5.5);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 3.5;
orbit.maxDistance = 12;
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
});
const cube = new THREE.Mesh(new RoundedBoxGeometry(2, 2, 2, 6, 0.16), material);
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
pictureControls.closeButton.onclick = () =>
  document.getElementById("settings")!.click();
updatePicture(pictureControls.state);

const specs: [keyof typeof values, string, number, number, string][] = [
  ["transmission", "透光", 0, 100, "%"],
  ["roughness", "磨砂", 0, 100, "%"],
  ["ior", "折射率", 100, 200, ""],
  ["thickness", "厚度", 0, 250, "%"],
  ["tint", "蓝色染色", 0, 100, "%"],
  ["reflection", "反光", 0, 200, "%"],
  ["radius", "圆角", 2, 45, "%"],
];
for (const [key, label, min, max] of specs) {
  const host = document.querySelector(
    key === "radius" ? "#shape-controls" : "#material-controls",
  )!;
  host.insertAdjacentHTML(
    "beforeend",
    `<label for="${key}">${label}<output id="${key}-value" for="${key}"></output></label><input type="range" id="${key}" min="${min}" max="${max}" value="${values[key]}">`,
  );
  document.getElementById(key)!.addEventListener("input", (event) => {
    values[key] = Number((event.target as HTMLInputElement).value);
    apply(key === "radius");
  });
}
function apply(rebuild = false, persist = true) {
  for (const [key, , min, max, suffix] of specs) {
    values[key] = THREE.MathUtils.clamp(values[key], min, max);
    (document.getElementById(key) as HTMLInputElement).value = String(
      values[key],
    );
    document.getElementById(`${key}-value`)!.textContent =
      key === "ior"
        ? (values[key] / 100).toFixed(2)
        : `${values[key]}${suffix}`;
  }
  applyModelMaterial(material, values);

  if (rebuild) {
    cube.geometry.dispose();
    cube.geometry = new RoundedBoxGeometry(2, 2, 2, 6, values.radius / 100);
  }
  translucency.syncMaterial();
  document
    .querySelectorAll<HTMLButtonElement>("[data-material]")
    .forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.material === selected),
      ),
    );
  if (persist)
    try {
      localStorage.setItem(storageKey, JSON.stringify({ selected, values }));
    } catch {
      /* The controls still work without persistence. */
    }
}
document.querySelectorAll<HTMLButtonElement>("[data-material]").forEach(
  (button) =>
    (button.onclick = () => {
      selected = button.dataset.material as Preset;
      values = { ...values, ...presets[selected] };
      apply();
    }),
);
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey || !event.newValue) return;
  try {
    const saved = JSON.parse(event.newValue);
    if (!(saved.selected in presets)) return;
    selected = saved.selected;
    for (const name of Object.keys(
      presets.glass,
    ) as (keyof typeof presets.glass)[]) {
      if (Number.isFinite(saved.values?.[name]))
        values[name] = saved.values[name];
    }
    apply(false, false);
  } catch {
    /* Ignore invalid external state. */
  }
});
document.getElementById("reset")!.onclick = () => {
  values = { ...presets[selected], radius: 16 };
  orbit.reset();
  apply(true);
};
document.getElementById("rotate")!.onclick = () => {
  orbit.autoRotate = !orbit.autoRotate;
  setActionIcon(
    document.getElementById("rotate")!,
    orbit.autoRotate ? "pause" : "play",
    orbit.autoRotate ? "暂停旋转" : "自动旋转",
  );
};
document.getElementById("settings")!.onclick = () => {
  const panel = document.getElementById("controls")!;
  panel.hidden = !panel.hidden;
  document
    .getElementById("settings")!
    .setAttribute("aria-expanded", String(!panel.hidden));
};
document.getElementById("capture")!.onclick = () => {
  const a = document.createElement("a");
  a.download = `object-${selected}.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
};
new ResizeObserver(() => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  print.resize(width, height);
  camera.aspect = width / height;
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
apply(true);
renderer.setAnimationLoop(() => {
  orbit.update();
  backdrop.position.copy(camera.position).normalize().multiplyScalar(-5);
  backdrop.quaternion.copy(camera.quaternion);
  translucency.renderMask(renderer, camera);
  print.composer.render();
});
