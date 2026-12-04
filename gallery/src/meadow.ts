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
import { addMeadowLandscape, meadowFlightZ } from "./meadow-landscape";
import { createModelMaterial, createPrintStage } from "./print-stage";
import { setupMeadowControls } from "./meadow-controls";

const camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 260);
camera.position.set(0, 2.7, 18);
camera.lookAt(0, 3.6, -3);
const stage = createPrintStage(camera, {
  pixelRatioLimit: 1.5,
  pigmentStrength: 0.92,
});
stage.renderer.toneMappingExposure = 1.06;
stage.print.backgroundRatio.value = 1;
stage.print.surfaceOpacity.value = 1;
stage.print.paperTextureStrength.value = 0.65;
stage.print.naturalSky.value = true;
stage.print.cyanotypeTone.value = 0.37;
stage.print.halftone.uniforms.screenEnabled.value = false;
stage.print.halftone.uniforms.dotSize.value = 3;
stage.print.halftone.uniforms.toneStrength.value = 1.45;
stage.print.halftone.uniforms.colorOffset.value = 0.52;
stage.print.highlightGlow.strength = 0.44;
const meadow = addMeadowLandscape(stage.scene);
const { restingPoints } = meadow;

function sceneFlock() {
  const agents = createFlock(18, restingPoints);
  agents.forEach((agent, i) => {
    agent.flightHeight = 2 + ((i * 1.7) % 6.5);
    if (i % 4 === 0) return;
    agent.position = [
      -13 + ((i * 7.3) % 26),
      2.4 + ((i * 1.4) % 7.8),
      meadowFlightZ + ((i % 5) - 2) * 2.1,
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
stage.start(
  swarm,
  (dt) => {
    if (reduced.matches) return false;
    accumulator += dt;
    if (accumulator < 1 / 60) return false;
    while (accumulator >= 1 / 60) {
      time += 1 / 60;
      meadow.update(time);
      stepFlock(flock, restingPoints, 1 / 60);
      accumulator -= 1 / 60;
    }
    stage.print.projectionOutput.uniforms.filmFrame.value = Math.floor(
      time * 24,
    );
    updateGeometry();
    return true;
  },
  true,
  merged,
);
setupMeadowControls(stage);
