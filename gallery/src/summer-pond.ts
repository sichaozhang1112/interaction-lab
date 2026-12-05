import * as T from "three";
import { loadFishSpecimen, swimmingFish } from "./fish-models";

import { TreePrint } from "./tree-print";
import { addPondLandscape, createPondCamera } from "./pond-landscape";
import { createPondWater } from "./pond-water";

const canvas = document.querySelector("canvas")!;
const renderer = new T.WebGLRenderer({ canvas });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const scene = new T.Scene();
const { bed, clock } = addPondLandscape(scene);
const { water, uniforms, refresh } = createPondWater();
scene.add(water);

const camera = createPondCamera();
const raycaster = new T.Raycaster();
const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
function pondPoint(u: number, v: number, depth: number) {
  raycaster.setFromCamera(new T.Vector2(2 * u - 1, 2 * v - 1), camera);
  plane.constant = depth;
  return raycaster.ray.intersectPlane(plane, new T.Vector3());
}

// Stage the first frame at the depths and apparent sizes of the reference school.
const school = [
  [0.69, 0.16, 0.17, 0.72],
  [0.51, 0.26, 0.2, 0.55],
  [0.73, 0.31, 0.27, 0.44],
  [0.455, 0.355, 0.25, 0.44],
  [0.63, 0.28, 0.33, 0.36],
  [0.84, 0.23, 0.3, 0.4],
  [0.54, 0.42, 0.41, 0.34],
  [0.72, 0.39, 0.38, 0.35],
].map(([u, v, depth, size], i) => {
  const mesh = new T.Group();
  const beat = new T.Uniform(i * 2.4);
  mesh.scale.setScalar(size);
  const phase = 0.9 + ((i * 1.73) % 2.1) + (i === 3 || i === 6 ? 2.4 : 0);
  const radius = 0.5 + ((i * 0.23) % 0.52);
  const origin = pondPoint(u, v, depth)!;
  mesh.position.copy(origin);
  mesh.rotation.y = Math.atan2(
    0.36 * Math.cos(phase),
    radius * Math.sin(phase),
  );
  origin.x -= radius * Math.cos(phase);
  origin.z -= 0.36 * Math.sin(phase);
  mesh.name = "Carp";
  scene.add(mesh);
  return {
    mesh,
    beat,
    origin,
    radius,
    phase,
    speed: 0.19 + ((i * 0.037) % 0.11),
    shift: new T.Vector2(),
    burst: new T.Vector2(),
  };
});

let schoolSettled = false;
loadFishSpecimen("common-carp")
  .then((specimen) => {
    for (const fish of school) fish.mesh.add(swimmingFish(specimen, fish.beat));
    schoolSettled = true;
  })
  .catch(() => {
    const status = document.querySelector<HTMLElement>("[role=status]")!;
    status.textContent = "The carp could not be loaded. Reload to try again.";
    status.hidden = false;
    schoolSettled = true;
  });

renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
const print = new TreePrint(renderer, scene, camera);
print.composer.renderTarget1.samples = print.composer.renderTarget2.samples = 2;
print.cyanotype.enabled = print.halftone.enabled = false;
print.highlightGlow.strength = 0.09;
const film = print.projectionOutput.uniforms;
film.saturation.value = 1.48;
film.filmGradeStrength.value = 0.66;
film.filmWarmth.value = 0.09;
film.filmContrast.value = 0.22;
film.filmGrainStrength.value = 0.47;
function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // Move along the bank in portrait to frame the house and the near fish together.
  const portrait = 1 - T.MathUtils.smoothstep(camera.aspect, 0.58, 1.5);
  camera.position.x = 1.3 * portrait;
  camera.lookAt(camera.position.x - 0.94 * portrait, 0.65, 0);
  camera.fov = 47 + 10 * portrait;
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  print.resize(width, height);
  refresh();
}
resize();
new ResizeObserver(resize).observe(canvas);
canvas.addEventListener("webglcontextrestored", () => {
  renderer.shadowMap.needsUpdate = true;
  refresh();
});

let nextRipple = 0;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const bounds = canvas.getBoundingClientRect();
  const u = (event.clientX - bounds.left) / bounds.width;
  const v = 1 - (event.clientY - bounds.top) / bounds.height;
  const impact = pondPoint(u, v, 0);
  if (!impact) return;
  const shore = raycaster.intersectObject(bed, false)[0];
  if (!shore || shore.point.y >= 0) return;
  const ripples = uniforms.ripples.value as T.Vector3[];
  ripples[nextRipple].set(impact.x, impact.z, uniforms.time.value);
  nextRipple = (nextRipple + 1) % ripples.length;
  for (const fish of school) {
    // A tap over a submerged fish sits in front of it on the surface.
    const below = pondPoint(u, v, -fish.mesh.position.y)!;
    const away = new T.Vector2(
      fish.mesh.position.x - below.x,
      fish.mesh.position.z - below.z,
    );
    const distance = away.length();
    if (distance < 1.15) {
      if (distance < 0.015)
        away.set(
          -Math.cos(fish.mesh.rotation.y),
          Math.sin(fish.mesh.rotation.y),
        );
      fish.burst
        .copy(away.normalize())
        .multiplyScalar(1.55 * (1 - distance / 1.15));
    }
  }
});

let previous = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.max(0, Math.min(0.06, (now - previous) / 1000));
  previous = now;
  if (
    !schoolSettled ||
    document.hidden ||
    renderer.getContext().isContextLost()
  )
    return;
  const time = (uniforms.time.value += dt);
  clock.value = time;
  for (const fish of school) {
    const { mesh, origin, radius, speed, burst, shift } = fish;
    const angle = fish.phase + time * speed;
    const dx = -radius * speed * Math.sin(angle) + burst.x - 0.65 * shift.x;
    const dz = 0.36 * speed * Math.cos(angle) + burst.y - 0.65 * shift.y;
    shift.multiplyScalar(Math.exp(-0.65 * dt)).addScaledVector(burst, dt);
    mesh.position.set(
      origin.x + radius * Math.cos(angle) + shift.x,
      origin.y + 0.015 * Math.sin(angle * 2),
      origin.z + 0.36 * Math.sin(angle) + shift.y,
    );
    const heading = Math.atan2(dz, -dx);
    const turn = heading - mesh.rotation.y;
    mesh.rotation.y +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
    fish.beat.value += dt * (4.5 + speed * 4 + burst.length() * 9);
    burst.multiplyScalar(Math.exp(-2.1 * dt));
  }
  film.filmFrame.value = Math.floor(time * 24);
  print.composer.render();
  canvas.classList.add("ready");
});
