import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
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

const canvas = document.querySelector("canvas")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 260);
camera.position.set(0, 2.7, 18);
camera.lookAt(0, 3.6, -3);

const scene = new THREE.Scene();
const restingPoints = addMeadowLandscape(scene);
scene.add(new THREE.HemisphereLight(0xdcecff, 0x988359, 1.15));
const sun = new THREE.DirectionalLight(0xffeed5, 2.35);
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
scene.add(sun);
// The landscape is static. Compute its shadows once and keep the flock animated.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

// Sample the meadow's own sky and vegetation for broad daylight reflections.
function captureDaylight() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0, 0.2, 240, {
    size: 64,
    position: new THREE.Vector3(0, 3, 0),
  });
  scene.environment = target.texture;
  pmrem.dispose();
  return target;
}
let environment = captureDaylight();
scene.environmentIntensity = 0.4;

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
const body = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.73,
  specularIntensity: 0.35,
});
const wings = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.53,
  specularIntensity: 0.42,
  clearcoat: 0.06,
  clearcoatRoughness: 0.65,
});
const swarm = createButterflyMesh(merged, body, wings);
scene.add(swarm);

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
let dirty = true;
function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  renderer.setSize(width, height, false);
  dirty = true;
}
new ResizeObserver(resize).observe(canvas);
resize();
canvas.addEventListener("webglcontextlost", () =>
  canvas.classList.remove("ready"),
);
canvas.addEventListener("webglcontextrestored", () => {
  scene.environment = null;
  environment.dispose();
  swarm.visible = false;
  renderer.shadowMap.needsUpdate = true;
  environment = captureDaylight();
  swarm.visible = true;
  dirty = true;
});
let previous = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
  previous = now;
  if (document.hidden || renderer.getContext().isContextLost()) return;
  if (!reduced.matches) {
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      stepFlock(flock, restingPoints, 1 / 60);
      time += 1 / 60;
      accumulator -= 1 / 60;
    }
    updateGeometry();
  } else if (!dirty) {
    return;
  }
  renderer.render(scene, camera);
  canvas.classList.add("ready");
  dirty = false;
});
