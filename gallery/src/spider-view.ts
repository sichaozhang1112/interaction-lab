import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createOrbWeaver } from "./orb-weaver";
import { planOrb } from "./orb-construction";
import { createArthropod } from "./arthropod-models";
import { spiders } from "./spider-species";
import { setupSpeciesPicker } from "./species-picker";
import { createModelMaterial, createPrintStage } from "./print-stage";

const plan = planOrb(),
  camera = new THREE.PerspectiveCamera(37, 1, 0.05, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
stage.renderer.toneMappingExposure = 0.88;
stage.print.halftone.uniforms.screenEnabled.value = false;
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.enableDamping = true;
orbit.minDistance = 2;
orbit.maxDistance = 19;
const webCenter = new THREE.Vector3(0, -0.17, 0);
orbit.target.copy(webCenter);
camera.position.set(0.18, 0.02, 4.85);
orbit.update();
orbit.addEventListener("change", stage.invalidate);
const { group, spider, body, poseAt } = createOrbWeaver(plan);
stage.scene.add(group);
const specimen = new THREE.Mesh(
  new THREE.BufferGeometry(),
  createModelMaterial(),
);
specimen.scale.setScalar(0.44);
specimen.position.copy(webCenter);
specimen.visible = false;
stage.scene.add(specimen);
let elapsed = 0;
// At specimen distance the frame follows the spider. Zooming out centers the complete web.
const lastFocus = webCenter.clone();
const focus = new THREE.Vector3();
function followSpider() {
  const distance = camera.position.distanceTo(orbit.target);
  const amount = 1 - THREE.MathUtils.smoothstep(distance, 4.5, 9.5);
  focus
    .copy(webCenter)
    .lerp(spider.position, group.visible ? amount : 0)
    .sub(lastFocus);
  if (focus.lengthSq() < 1e-10) return false;
  orbit.target.add(focus);
  camera.position.add(focus);
  lastFocus.add(focus);
  return true;
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const replay = document.querySelector<HTMLButtonElement>("#web-replay")!;
let playing = !reduced.matches;
poseAt(elapsed);
replay.addEventListener("click", () => {
  elapsed = 0;
  playing = true;
  poseAt(0);
  stage.invalidate();
});
reduced.addEventListener("change", () => {
  playing = !reduced.matches && elapsed < plan.duration;
  stage.invalidate();
});
setupSpeciesPicker(spiders, (species) => {
  const weaving = species.id === "clavata";
  group.visible = weaving;
  specimen.visible = !weaving;
  replay.hidden = !weaving;
  if (!weaving) {
    specimen.geometry.dispose();
    specimen.geometry.copy(createArthropod("spider", 45, "morpho", species.id));
  }
  stage.canvas.setAttribute(
    "aria-label",
    weaving
      ? "Female Joro spider building a hoof-shaped orb web"
      : species.name + " specimen",
  );
  stage.invalidate();
});
stage.start(
  body,
  (dt) => {
    if (!playing || !group.visible) {
      const followed = followSpider();
      return orbit.update() || followed;
    }
    elapsed = Math.min(plan.duration, elapsed + dt);
    poseAt(elapsed);
    followSpider();
    orbit.update();
    if (elapsed === plan.duration) playing = false;
    return true;
  },
  false,
);
