import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createArthropod, createButterflyMesh } from "./arthropod-models";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  createFlock,
  stepFlock,
  wingAngle,
  type Vec3,
} from "./butterfly-motion";
import { createCloudGeometry } from "./cloud-volume";
import { createModelMaterial, createPrintStage } from "./print-stage";
import { createDreamcatcher, createSilkWeb } from "./silk-web";

const kind = document.body.dataset.work;
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 5;
orbit.maxDistance = 18;

let geometry: THREE.BufferGeometry;
switch (kind) {
  case "object":
    geometry = new RoundedBoxGeometry(2, 2, 2, 6, 0.45);
    camera.position.set(4, 3, 5.5);
    orbit.minDistance = 3.5;
    orbit.maxDistance = 12;
    break;
  case "butterfly":
  case "spider":
    geometry =
      kind === "butterfly"
        ? createArthropod("butterfly", 0, "morpho", "clavata", "animated")
        : createArthropod("spider", 45);
    camera.position.set(0, -0.4, 10);
    break;
  case "web":
  case "dreamcatcher":
    geometry =
      kind === "web"
        ? createSilkWeb(60, 90, 55)
        : createDreamcatcher(60, 90, 55);
    camera.position.set(0.8, 0.5, 12);
    break;
  case "cloud":
    geometry = createCloudGeometry();
    camera.position.set(1.4, 1.6, 16);
    orbit.minDistance = 6;
    orbit.maxDistance = 24;
    break;
  default:
    throw new Error(`Unknown gallery model: ${kind}`);
}
const material = createModelMaterial({ vertexColors: kind !== "object" });
const mesh =
  kind === "butterfly"
    ? createButterflyMesh(geometry, material)
    : new THREE.Mesh(geometry, material);
stage.scene.add(mesh);
orbit.addEventListener("change", stage.invalidate);
orbit.update();

if (kind === "butterfly") {
  const deformation = new ButterflyDeformation(geometry);
  deformation.apply(12);
  const restingPoint: Vec3[] = [[0, 0, 0]];
  const motion = createFlock(1, restingPoint);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let time = 0;
  let accumulator = 0;
  stage.start(
    mesh,
    (dt) => {
      const moved = orbit.update();
      if (reduced.matches) return moved;
      time += dt;
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        stepFlock(motion, restingPoint, 1 / 60);
        accumulator -= 1 / 60;
      }
      const agent = motion[0];
      deformation.apply(wingAngle(agent, time));
      mesh.position.y =
        agent.state === "waiting" ? 0 : 0.09 * Math.sin(time * 6);
      mesh.rotation.z =
        agent.state === "flying" ? 0.07 * Math.sin(time * 1.5) : 0;
      return true;
    },
    true,
    geometry,
  );
} else {
  stage.start(mesh, () => orbit.update());
}
