import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createArthropod, createButterflyMesh } from "./arthropod-models";
import { butterflies } from "./butterfly-species";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  createMeadowFlock,
  createMeadowFlockParameters,
  scatterFlock,
  stepFlock,
  wingAngle,
} from "./butterfly-motion";
import {
  addMeadowLandscape,
  createMeadowCamera,
  frameMeadowCamera,
} from "./meadow-landscape";
import { createModelMaterial, createPrintStage } from "./print-stage";
import { setupMeadowControls } from "./meadow-controls";
import { createMeadowEffects, parseEffectMode } from "./meadow-effects";

const camera = createMeadowCamera();
const stage = createPrintStage(camera, {
  pixelRatioLimit: 1.5,
  pigmentStrength: 0.92,
  onResize: (width, height) => frameMeadowCamera(camera, width / height),
});
stage.renderer.toneMappingExposure = 1.06;
stage.print.backgroundRatio.value = 0.68;
stage.print.surfaceOpacity.value = 1;
stage.print.paperTextureStrength.value = 0;
stage.print.naturalSky.value = true;
stage.print.cyanotypeTone.value = 0.36;
const film = stage.print.projectionOutput.uniforms;
film.saturation.value = 1.61;
film.filmGradeStrength.value = 0.66;
film.filmWarmth.value = 0.09;
film.filmContrast.value = 0.22;
film.filmGrainStrength.value = 0.47;
stage.print.halftone.uniforms.screenEnabled.value = false;
stage.print.halftone.uniforms.dotSize.value = 3;
stage.print.halftone.uniforms.toneStrength.value = 1.45;
stage.print.halftone.uniforms.colorOffset.value = 0.52;
stage.print.highlightGlow.strength = 0.44;
const sun = new THREE.DirectionalLight(0xfff4df, 2.2);
sun.position.set(-32, 34, 24);
stage.scene.add(sun);
const effects = createMeadowEffects(stage);
const initialEffect = parseEffectMode(
  new URLSearchParams(location.search).get("effect"),
);
const meadow = addMeadowLandscape(stage.scene);
const { restingPoints } = meadow;

const flock = createMeadowFlock(restingPoints);
const flockSettings = createMeadowFlockParameters();
const templates = butterflies.map((species) =>
  createArthropod("butterfly", 0, species.id, "clavata", "flock"),
);
const templateDeformations = templates.map((g) => new ButterflyDeformation(g));
const speciesSlots = flock.map((_, i) => (i * 5) % butterflies.length);
const individualScales = flock.map((_, i) => {
  const species = butterflies[speciesSlots[i]];
  return 0.2 * species.scale * (0.94 + ((i * 0.17) % 0.12));
});
const merged = mergeGeometries(
  speciesSlots.map((slot) => templates[slot]),
  false,
)!;
const swarm = createButterflyMesh(merged, createModelMaterial());
stage.scene.add(swarm);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
stage.canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || document.body.classList.contains("picture-open"))
    return;
  const rect = stage.canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  const { origin, direction } = raycaster.ray;
  if (
    scatterFlock(
      flock,
      [origin.x, origin.y, origin.z],
      [direction.x, direction.y, direction.z],
    ) > 0
  ) {
    stage.invalidate();
  }
  effects.triggerBurst();
});

let time = 0;
let accumulator = 0;
const matrix = new THREE.Matrix4(),
  rotation = new THREE.Quaternion(),
  qYaw = new THREE.Quaternion(),
  qPitch = new THREE.Quaternion(),
  qRoll = new THREE.Quaternion(),
  xAxis = new THREE.Vector3(1, 0, 0),
  yAxis = new THREE.Vector3(0, 1, 0),
  scale = new THREE.Vector3(),
  position = new THREE.Vector3();

function updateGeometry(): void {
  const outputPosition = merged.getAttribute("position").array as Float32Array;
  const outputNormal = merged.getAttribute("normal").array as Float32Array;
  let offset = 0;
  flock.forEach((agent, i) => {
    const flying = agent.state !== "waiting";
    const heading =
      agent.heading ??
      (flying
        ? Math.atan2(-agent.velocity[0], -agent.velocity[2])
        : agent.phase);
    let airborne = flying ? 1 : 0;
    if (agent.state === "taking-off" || agent.state === "landing") {
      const t = THREE.MathUtils.smoothstep(agent.age / agent.duration, 0, 1);
      airborne = agent.state === "landing" ? 1 - t : t;
    }
    const horiz = Math.hypot(agent.velocity[0], agent.velocity[2]);
    const climb = flying
      ? THREE.MathUtils.clamp(
          Math.atan2(agent.velocity[1], Math.max(horiz, 0.35)),
          -0.38,
          0.52,
        )
      : 0;
    const pitch =
      -Math.PI / 2 + THREE.MathUtils.lerp(0.12, 0.48 + climb * 0.65, airborne);
    const bank =
      ((agent.bank ?? 0) + 0.08 * Math.sin(time * 2.1 + agent.phase)) *
      airborne;
    qYaw.setFromAxisAngle(yAxis, heading);
    qPitch.setFromAxisAngle(xAxis, pitch);
    qRoll.setFromAxisAngle(yAxis, bank);
    rotation.copy(qYaw).multiply(qPitch).multiply(qRoll);
    position.fromArray(agent.position);
    scale.setScalar(individualScales[i]);
    matrix.compose(position, rotation, scale);
    const deformation = templateDeformations[speciesSlots[i]];
    deformation.applyInto(
      wingAngle(agent, time),
      matrix,
      outputPosition,
      outputNormal,
      offset,
    );
    offset += deformation.vertexCount * 3;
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
      stepFlock(flock, restingPoints, 1 / 60, flockSettings);
      accumulator -= 1 / 60;
    }
    film.filmFrame.value = Math.floor(time * 24);
    effects.update(time, dt);
    updateGeometry();
    return true;
  },
  // Swarm vertices live in world space, so shrinking the inner shell would pull it toward the origin.
  false,
  merged,
);
setupMeadowControls(stage, flockSettings, effects);
if (initialEffect) effects.setMode(initialEffect);
