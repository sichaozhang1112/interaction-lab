import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  createArthropod,
  createButterflyMesh,
  setButterflyGeometry,
} from "./arthropod-models";
import { butterflies } from "./butterfly-species";
import { setupSpeciesPicker } from "./species-picker";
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
  butterflies[0].id,
  "clavata",
  "animated",
);
camera.position.set(0, -0.4, 10);
const mesh = createButterflyMesh(geometry, createModelMaterial());
stage.scene.add(mesh);
orbit.addEventListener("change", stage.invalidate);
orbit.update();

let deformation = new ButterflyDeformation(geometry);
deformation.apply(12);
const restingPoint: Vec3[] = [[0, 0, 0]];
const motion = createFlock(1, restingPoint);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let time = 0;
let accumulator = 0;
let legTuck = 0;
const wingMesh = mesh.getObjectByName("Butterfly wings") as THREE.Mesh;
stage.canvas.setAttribute("aria-label", butterflies[0].name + " specimen");
setupSpeciesPicker(butterflies, (species) => {
  // Keep the geometry objects already registered with the three print passes.
  mesh.geometry.dispose();
  wingMesh.geometry.dispose();
  geometry.dispose();
  geometry.copy(
    createArthropod("butterfly", 0, species.id, "clavata", "animated"),
  );
  setButterflyGeometry(geometry, mesh.geometry, wingMesh.geometry);
  deformation = new ButterflyDeformation(geometry);
  const angle = reduced.matches ? 12 : wingAngle(motion[0], time);
  deformation.apply(
    angle,
    undefined,
    reduced.matches
      ? undefined
      : { time, tuck: legTuck, flap: THREE.MathUtils.degToRad(angle) },
  );
  mesh.scale.setScalar(species.scale / butterflies[0].scale);
  stage.canvas.setAttribute("aria-label", species.name + " specimen");
  stage.invalidate();
});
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
    const targetTuck =
      agent.state === "waiting" ? 0 : agent.state === "flying" ? 1 : 0.6;
    legTuck += (targetTuck - legTuck) * (1 - Math.exp(-dt * 4.5));
    const angle = wingAngle(agent, time);
    deformation.apply(angle, undefined, {
      time,
      tuck: legTuck,
      flap: THREE.MathUtils.degToRad(angle),
    });
    mesh.position.y = agent.state === "waiting" ? 0 : 0.09 * Math.sin(time * 6);
    mesh.rotation.z =
      agent.state === "flying" ? 0.07 * Math.sin(time * 1.5) : 0;
    return true;
  },
  true,
  geometry,
);
