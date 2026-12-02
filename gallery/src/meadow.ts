import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createArthropod, createButterflyMesh } from "./arthropod-models";
import { butterflies } from "./butterfly-species";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  createFlock,
  beginBehavior,
  stepFlock,
  wingAngle,
} from "./butterfly-motion";
import { addMeadowLandscape } from "./meadow-landscape";
import { createModelMaterial, createPrintStage } from "./print-stage";

const camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 260);
camera.position.set(0, 2.7, 18);
const stage = createPrintStage(camera, { pixelRatioLimit: 1.5 });
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.target.set(0, 3.6, -3);
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 9;
orbit.maxDistance = 32;
orbit.minPolarAngle = Math.PI * 0.23;
orbit.maxPolarAngle = Math.PI * 0.518;
orbit.addEventListener("change", stage.invalidate);
orbit.update();

const restingPoints = addMeadowLandscape(stage.scene);
const sun = new THREE.DirectionalLight(0xfff5e9, 2.1);
sun.position.set(-24, 35, 21);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -40,
  right: 40,
  top: 40,
  bottom: -40,
  far: 105,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.028;
stage.scene.add(sun);
// The landscape is static. Compute its shadows once and keep the flock animated.
stage.renderer.shadowMap.enabled = true;
stage.renderer.shadowMap.autoUpdate = false;
stage.renderer.shadowMap.needsUpdate = true;
stage.print.halftone.enabled = false;
stage.print.highlightGlow.strength = 0.04;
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
const swarm = createButterflyMesh(merged, createModelMaterial());
stage.scene.add(swarm);

let time = 0;
let accumulator = 0;
const matrix = new THREE.Matrix4(),
  angles = new THREE.Euler(),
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
    let airborne = flying ? 1 : 0;
    if (agent.state === "taking-off" || agent.state === "landing") {
      const t = THREE.MathUtils.smoothstep(agent.age / agent.duration, 0, 1);
      airborne = agent.state === "landing" ? 1 - t : t;
    }
    rotation.setFromEuler(
      angles.set(
        THREE.MathUtils.lerp(-Math.PI / 2, -0.2 + bank, airborne),
        Math.sin(heading) * 0.4,
        Math.cos(heading) * 0.3 * airborne,
        "YXZ",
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
  const moved = orbit.update();
  if (reduced.matches) return moved;
  accumulator += dt;
  while (accumulator >= 1 / 60) {
    stepFlock(flock, restingPoints, 1 / 60);
    time += 1 / 60;
    accumulator -= 1 / 60;
  }
  updateGeometry();
  return true;
});
