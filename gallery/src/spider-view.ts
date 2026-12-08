import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createOrbWeaver } from "./orb-weaver";
import { planOrb } from "./orb-construction";
import { spiders } from "./spider-species";
import { setupSpeciesPicker } from "./species-picker";
import { createPrintStage } from "./print-stage";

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
const { group, spider, body, poseAt, pluckRay, vibrating, setSpecies } =
  createOrbWeaver(plan);
stage.scene.add(group);
let elapsed = 0;
let webClock = 0;
// At specimen distance the frame follows the spider. Zooming out centers the complete web.
const lastFocus = webCenter.clone();
const focus = new THREE.Vector3();
function followSpider() {
  const distance = camera.position.distanceTo(orbit.target);
  const amount = 1 - THREE.MathUtils.smoothstep(distance, 4.5, 9.5);
  focus.copy(webCenter).lerp(spider.position, amount).sub(lastFocus);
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
  webClock = 0;
  playing = true;
  poseAt(0, undefined, 0);
  stage.invalidate();
});
reduced.addEventListener("change", () => {
  playing = !reduced.matches && elapsed < plan.duration;
  stage.invalidate();
});
setupSpeciesPicker(spiders, (species) => {
  setSpecies(species.id);
  if (elapsed >= plan.duration && !reduced.matches) {
    elapsed = 0;
    playing = true;
  }
  poseAt(elapsed, undefined, webClock);
  stage.canvas.setAttribute(
    "aria-label",
    species.name + " building a hoof-shaped orb web",
  );
  stage.invalidate();
});
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let press: { x: number; y: number } | null = null;
stage.canvas.addEventListener("pointerdown", (event) => {
  press = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
});
stage.canvas.addEventListener("pointercancel", () => {
  press = null;
});
stage.canvas.addEventListener("pointerup", (event) => {
  if (!press || event.button !== 0) return;
  const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
  press = null;
  if (moved >= 6) return;
  const rect = stage.canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  if (pluckRay(raycaster.ray)) stage.invalidate();
});
stage.start(
  body,
  (dt) => {
    const active = playing || vibrating();
    if (!active) {
      const followed = followSpider();
      return orbit.update() || followed;
    }
    webClock += dt;
    if (playing) elapsed = Math.min(plan.duration, elapsed + dt);
    poseAt(elapsed, undefined, webClock);
    if (!vibrating()) followSpider();
    orbit.update();
    if (elapsed === plan.duration) playing = false;
    return true;
  },
  false,
);
