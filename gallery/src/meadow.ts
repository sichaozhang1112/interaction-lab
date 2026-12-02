import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createArthropod } from "./arthropod-models";
import { butterflies } from "./butterfly-species";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  createFlock,
  beginBehavior,
  stepFlock,
  wingAngle,
  type Vec3,
} from "./butterfly-motion";
import { addMeadowBackground } from "./meadow-background";
import { createModelMaterial, createPrintStage } from "./print-stage";

const camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 100);
camera.position.set(0, 4.5, 22);
camera.lookAt(0, 4.5, 0);
camera.updateMatrixWorld();
const stage = createPrintStage(camera, { pixelRatioLimit: 1.5 });
addMeadowBackground(stage.print, stage.textures);
// Resting coordinates belong to the photographic flower band, not scene geometry.
const restingPoints: Vec3[] = Array.from({ length: 24 }, (_, i) => [
  -10 + ((i * 3.7) % 20),
  -1.15 + (i % 3) * 0.18,
  -2 + (i % 5) * 0.8,
]);
function sceneFlock() {
  const agents = createFlock(18, restingPoints);
  agents.forEach((agent, i) => {
    agent.flightHeight = 2 + ((i * 1.7) % 6.5);
    if (i % 4 === 0) return;
    agent.position = [
      -8 + ((i * 4.7) % 16),
      2 + ((i * 1.1) % 7),
      ((i % 4) - 1.5) * 1.2,
    ];
    beginBehavior(agent, "flying");
    agent.age = (i % 5) * 0.7;
  });
  return agents;
}
const flock = sceneFlock();
const templates = butterflies.map((species) =>
  createArthropod("butterfly", 0, species.id, "clavata", "flock"),
);
const geometries = flock.map((_, i) => templates[i % templates.length].clone());
const deformations = geometries.map((g) => new ButterflyDeformation(g));
const merged = mergeGeometries(geometries, false)!;
const swarm = new THREE.Mesh(merged, createModelMaterial());
swarm.frustumCulled = false;
stage.scene.add(swarm);

let time = 0;
let accumulator = 0;
const matrix = new THREE.Matrix4(),
  rotation = new THREE.Quaternion(),
  scale = new THREE.Vector3(0.32, 0.32, 0.32),
  position = new THREE.Vector3();
function updateGeometry(): void {
  const outputPosition = merged.getAttribute("position").array as Float32Array;
  const outputNormal = merged.getAttribute("normal").array as Float32Array;
  let offset = 0;
  flock.forEach((agent, i) => {
    const flying = agent.state !== "waiting";
    const heading = flying
      ? Math.atan2(-agent.velocity[0], -agent.velocity[2])
      : agent.phase;
    const bank =
      agent.state === "flying" ? 0.14 * Math.sin(time * 1.7 + agent.phase) : 0;
    rotation.setFromEuler(
      new THREE.Euler(
        -0.2 + bank,
        Math.sin(heading) * 0.4,
        Math.cos(heading) * 0.3,
      ),
    );
    position.fromArray(agent.position);
    matrix.compose(position, rotation, scale);
    deformations[i].apply(wingAngle(agent, time), matrix);
    const p = geometries[i].getAttribute("position").array as Float32Array;
    const n = geometries[i].getAttribute("normal").array as Float32Array;
    outputPosition.set(p, offset);
    outputNormal.set(n, offset);
    offset += p.length;
  });
  merged.getAttribute("position").needsUpdate = merged.getAttribute(
    "normal",
  ).needsUpdate = true;
}
updateGeometry();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
stage.start(swarm, (dt) => {
  if (reduced.matches) return false;
  accumulator += dt;
  while (accumulator >= 1 / 60) {
    stepFlock(flock, restingPoints, 1 / 60);
    time += 1 / 60;
    accumulator -= 1 / 60;
  }
  updateGeometry();
  return true;
});
