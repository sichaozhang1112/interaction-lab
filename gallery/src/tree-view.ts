import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { readFixedView } from "./fixed-tree-view";
import { GrowingTree } from "./growing-tree";
import { PrintedSky } from "./printed-sky";
import { createModelMaterial, createPrintStage } from "./print-stage";

const withClouds = document.body.dataset.work === "tree-clouds";
const view = readFixedView(withClouds ? location.hash : "");
const camera = new THREE.PerspectiveCamera(view.fov, view.aspect, 0.05, 300);
const stage = createPrintStage(camera, { toneMapping: THREE.NoToneMapping });
const material = createModelMaterial(
  withClouds
    ? { clearcoat: 0, attenuationDistance: Infinity, wireframe: view.wireframe }
    : {},
);
const tree = new GrowingTree(material);
tree.setRelief(view.relief / 100);
tree.update((tree.endTime * view.growth) / 100);
stage.scene.add(tree.group);
const mesh = tree.group.children[0] as THREE.Mesh<
  THREE.BufferGeometry,
  THREE.MeshPhysicalMaterial
>;

if (withClouds) {
  camera.position.fromArray(view.camera);
  camera.lookAt(new THREE.Vector3().fromArray(view.target));
  const sky = new PrintedSky();
  sky.setIllumination(1.5);
  stage.scene.add(sky.mesh);
  stage.print.halftone.uniforms.dotSize.value = view.dotSize;
  stage.print.halftone.uniforms.blue.value = view.cyanotype;
  stage.print.cyanotype.enabled = view.cyanotype;
  stage.print.halftone.enabled = view.halftone;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let elapsed = 0;
  sky.update(elapsed, camera);
  stage.start(
    mesh,
    (dt) => {
      if (reduced.matches) return false;
      elapsed += dt;
      sky.update(elapsed, camera);
      return true;
    },
    false,
  );
} else {
  stage.scene.background = new THREE.Color(0x222629);
  const orbit = new OrbitControls(camera, stage.canvas);
  stage.canvas.classList.add("orbit");
  orbit.enableDamping = true;
  orbit.minDistance = 1.5;
  orbit.maxDistance = 120;
  orbit.target.set(0, 2, 0);
  const distance = camera.aspect < 0.8 ? 47 : 34;
  camera.position
    .copy(orbit.target)
    .addScaledVector(new THREE.Vector3(0.15, 0.07, 1).normalize(), distance);
  orbit.addEventListener("change", stage.invalidate);
  orbit.update();
  stage.start(mesh, () => orbit.update(), false);
}
