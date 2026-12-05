import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { setupSpeciesPicker } from "./species-picker";
import { createPrintStage } from "./print-stage";
import { fishSpecies, loadFishSpecimen, swimmingFish } from "./fish-models";

const camera = new T.PerspectiveCamera(38, 1, 0.015, 40);
const stage = createPrintStage(camera, { pixelRatioLimit: 1.5 });
// Develop the pale and dark specimen scans on the same cyanotype paper.
const exposure = {
  "common-carp": 0.39,
  "crucian-carp": 0.24,
  "amur-catfish": 0.82,
  stickleback: 0.43,
};
stage.print.halftone.uniforms.screenEnabled.value = false;
camera.position.set(-0.48, 0.18, 1.78);
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 0.48;
orbit.maxDistance = 5;
orbit.update();
orbit.addEventListener("change", stage.invalidate);

const source = document.querySelector<HTMLAnchorElement>(".specimen-source")!;
const status = document.querySelector<HTMLElement>("[role=status]")!;
type Fish = (typeof fishSpecies)[number];
let selected: Fish;
const beat = new T.Uniform(0);
const specimens = new Map<string, Promise<T.Group>>();
let shown: T.Group | undefined;
async function showSelected(species: Fish) {
  selected = species;
  status.textContent = "Loading…";
  let pending = specimens.get(species.id);
  if (!pending) {
    pending = loadFishSpecimen(species.id).then((model) =>
      swimmingFish(model, beat),
    );
    specimens.set(species.id, pending);
  }
  try {
    const model = await pending;
    if (selected !== species) return;
    shown?.removeFromParent();
    shown = model;
    stage.renderer.toneMappingExposure = exposure[species.id];
    stage.scene.add(model);
    stage.canvas.setAttribute("aria-label", species.name + " specimen");
    source.textContent = species.scientific;
    source.href = "https://sketchfab.com/models/" + species.source;
    source.setAttribute(
      "aria-label",
      "Original specimen: " + species.scientific,
    );
    status.textContent = "";
    stage.invalidate();
  } catch {
    specimens.delete(species.id);
    if (selected === species) {
      shown?.removeFromParent();
      shown = undefined;
      source.removeAttribute("href");
      source.textContent = "";
      stage.canvas.setAttribute("aria-label", "Fish specimen unavailable");
      status.textContent =
        "Specimen unavailable. Select another fish or reload.";
      stage.invalidate();
    }
  }
}
setupSpeciesPicker(fishSpecies, showSelected);
void showSelected(fishSpecies[0]);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
stage.start(null, (dt) => {
  const zoom = Math.min(1.75, camera.aspect);
  const resized = zoom !== camera.zoom;
  if (resized) {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  const moved = orbit.update();
  if (!shown || reduced.matches) return moved || resized;
  beat.value += dt * 2.4;
  return true;
});
