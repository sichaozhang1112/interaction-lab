import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createArthropod, createButterflyMesh } from "./arthropod-models";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  createFlock,
  stepFlock,
  wingAngle,
  type Vec3,
} from "./butterfly-motion";
import { createModelMaterial, createPrintStage } from "./print-stage";

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 5;
orbit.maxDistance = 18;

const geometry = createArthropod(
  "butterfly",
  0,
  "morpho",
  "clavata",
  "animated",
);
camera.position.set(0, -0.4, 10);
const mesh = createButterflyMesh(geometry, createModelMaterial());
stage.scene.add(mesh);
orbit.addEventListener("change", stage.invalidate);
orbit.update();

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
    mesh.position.y = agent.state === "waiting" ? 0 : 0.09 * Math.sin(time * 6);
    mesh.rotation.z =
      agent.state === "flying" ? 0.07 * Math.sin(time * 1.5) : 0;
    return true;
  },
  true,
  geometry,
);
